import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type Scan } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service.js';
import { recordMappingMiss } from '../../common/metrics.js';
import type {
  Control,
  DetectorName,
  Mapping,
  Scanner,
  Severity,
} from '../rule-pack/rule-pack.schemas.js';
import { RulePackService } from '../rule-pack/rule-pack.service.js';
import type { LoadedRulePack } from '../rule-pack/rule-pack.loader.js';
import { resolveMappings, type FindingStatus, type MappedFinding } from './mapping.resolver.js';
import { inventoryEvidence, type InventoryReportLike } from './inventory-evidence.js';
import {
  buildDetectorStatuses,
  evaluateControls,
  type AttestationForEvaluator,
  type ControlEvidence,
  type ControlResultLike,
} from './control-evaluator.js';
import { computeConsentGatingRatio } from './consent-gating.js';
import {
  isScoringV2,
  LEGACY_SCORING_VERSION,
  SCORING_V2_VERSION,
  scoreScanVersioned,
  scoringVersionForNewScan,
  type ScoreCounts,
  type VersionedScoreInput,
} from './scoring.engine.js';
import { isSuppressed } from './suppression.js';
import { factsFrom, type RepoFacts } from './applicability.js';
import { assessmentEventFields, scanAssessmentUpdate } from './assessment-fields.js';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service.js';

export interface MapAndScoreResult {
  score: number | null;
  grade: string | null;
  sectionScores: Record<string, number | null>;
  counts: Pick<ScoreCounts, 'critical' | 'high' | 'medium' | 'low' | 'info' | 'total'>;
  coverage: 'full' | 'partial';
  rulePackVersion: string;
  scoringVersion: string;
  evidenceCoverage: number | null;
  verdictCounts: Record<string, number>;
  unknownControls: string[];
  openGaps: number;
  gradeWithheldReason: 'partial_coverage' | 'insufficient_evidence' | null;
  consentGatingRatio: number | null;
  findings: {
    mapped: number;
    unmapped: number;
    suppressed: number;
    new: number;
    persistent: number;
    reopened: number;
    resolved: number;
  };
}

interface Lifecycle {
  status: FindingStatus;
  isNew: boolean;
  firstSeenAt: Date;
}

/**
 * P4-06 / P4-09 / P4-10 / P4-11.
 *
 * Turns the runner's raw findings into DPDPA-mapped findings, compares them
 * with the previous completed scan of the same repository, and persists the
 * deterministic score. Runs inside the completion transaction so a scan never
 * ends up half-mapped.
 */
@Injectable()
export class ScanScoringService {
  private readonly logger = new Logger(ScanScoringService.name);
  private persisted: Promise<Map<string, string>> | undefined;

  constructor(
    private readonly pack: RulePackService,
    private readonly prisma: PrismaService,
    private readonly flags: FeatureFlagsService,
  ) {}

  async mapAndScore(
    scan: Scan,
    facts: RepoFacts,
    coverage: Record<string, string>,
    tx: Prisma.TransactionClient,
    inventory?: InventoryReportLike,
  ): Promise<MapAndScoreResult> {
    const v2Enabled = this.flags.isEnabled('dpdpa_readiness_v2', false);
    const loaded = v2Enabled ? await this.pack.loadV2() : await this.pack.load();
    const ruleIds = await this.ensureRules(loaded);
    const raw = await tx.scannerFinding.findMany({
      where: { scanId: scan.id },
      orderBy: { id: 'asc' },
    });
    const lifecycle = await this.previousLifecycle(scan, tx);

    const now = new Date();
    const scored: { controlCode: string | null; severity: Severity; status: FindingStatus }[] = [];
    const currentFingerprints = new Set<string>();
    const tally = {
      mapped: 0,
      unmapped: 0,
      suppressed: 0,
      new: 0,
      persistent: 0,
      reopened: 0,
    };
    const evidence: ControlEvidence[] = [];

    for (const row of raw) {
      const mapped = resolveMappings(
        {
          scanner: row.scanner,
          scannerRuleId: row.scannerRuleId,
          scannerRuleVersion: row.scannerRuleVersion ?? undefined,
          scannerSeverity: row.severity,
          filePath: row.filePath,
          lineStart: row.lineStart,
          lineEnd: row.lineEnd,
          message: row.message,
          evidenceHash: row.evidenceHash,
          fingerprint: row.fingerprint,
          context: asRecord(row.context),
        },
        loaded.mappings,
        loaded.controlsByCode,
      );

      const rows = mapped
        .filter((finding) => {
          const suppressed = isSuppressed(
            {
              scanner: finding.scanner,
              controlCode: finding.controlCode,
              filePath: finding.filePath,
              evidenceHash: finding.evidenceHash,
            },
            loaded.suppressions,
            now,
          );
          if (suppressed) tally.suppressed += 1;
          return !suppressed;
        })
        .map((finding, index) => ({
          finding,
          row: index === 0 ? row : undefined,
        }));

      // Every mapping for this raw finding was suppressed: drop the row rather
      // than leaving it behind as an unmapped finding.
      if (mapped.length > 0 && rows.length === 0) {
        await tx.scannerFinding.delete({ where: { id: row.id } });
        continue;
      }

      for (const { finding, row: existing } of rows) {
        const previous = lifecycle.get(finding.fingerprint);
        const status: FindingStatus =
          previous === undefined
            ? 'open'
            : previous.status === 'fixed'
              ? 'reopened'
              : previous.status;
        const seen: Lifecycle = {
          status,
          isNew: previous === undefined,
          firstSeenAt: previous?.firstSeenAt ?? now,
        };

        const data = {
          controlCode: finding.controlCode,
          kind: kindFor(finding),
          detector: finding.scanner,
          dpdpaRuleId: finding.controlCode ? (ruleIds.get(finding.controlCode) ?? null) : null,
          severity: finding.severity,
          confidence: finding.confidence,
          fingerprint: finding.fingerprint,
          status: seen.status,
          isNew: seen.isNew,
          firstSeenAt: seen.firstSeenAt,
          lastSeenAt: now,
          context: {
            ...finding.context,
            ...(finding.rationale === null ? {} : { rationale: finding.rationale }),
            ...(finding.remediation === null ? {} : { remediation: finding.remediation }),
          } as Prisma.InputJsonValue,
        };

        if (existing) {
          await tx.scannerFinding.update({ where: { id: existing.id }, data });
        } else {
          await tx.scannerFinding.create({
            data: {
              ...data,
              scanId: scan.id,
              orgId: scan.orgId,
              scanner: finding.scanner,
              scannerRuleId: finding.scannerRuleId,
              scannerRuleVersion: finding.scannerRuleVersion,
              filePath: finding.filePath,
              lineStart: finding.lineStart,
              lineEnd: finding.lineEnd,
              message: finding.message,
              evidenceRedacted: row.evidenceRedacted,
              evidenceHash: finding.evidenceHash,
            },
          });
        }

        currentFingerprints.add(finding.fingerprint);
        scored.push({ controlCode: finding.controlCode, severity: finding.severity, status });
        evidence.push({
          controlCode: finding.controlCode,
          kind: kindFor(finding),
          scanner: finding.scanner,
          scannerRuleId: finding.scannerRuleId,
          evidenceHash: finding.evidenceHash,
          filePath: finding.filePath,
          lineStart: finding.lineStart,
          lineEnd: finding.lineEnd,
          fingerprint: finding.fingerprint,
          severity: finding.severity,
          confidence: finding.confidence,
          status,
        });
        if (finding.controlCode === null) {
          tally.unmapped += 1;
          recordMappingMiss(row.scanner, row.scannerRuleId);
        } else tally.mapped += 1;
        if (seen.isNew) tally.new += 1;
        else if (seen.status === 'reopened') tally.reopened += 1;
        else tally.persistent += 1;
      }
    }

    // P4-13: unmapped findings are a platform-quality signal; a spike means the
    // pinned scanner emitted a rule the pack no longer knows about.
    if (tally.unmapped > 0) {
      this.logger.warn(
        `mapping_miss scan=${scan.id} count=${tally.unmapped} rule_pack=${loaded.pack}`,
      );
    }

    const coverageMode = coverageFor(coverage);
    const scoringVersion = scoringVersionForNewScan(v2Enabled);
    const detectorStatuses = {
      ...buildDetectorStatuses(coverage),
      ...(inventory?.detectorStatuses ?? {}),
    };
    const consentGatingRatio = isScoringV2(scoringVersion)
      ? computeConsentGatingRatio({
          facts: { ...facts, inventory: inventory?.facts ?? [] },
          detectorStatuses,
        })
      : null;
    let evaluation: ReturnType<typeof evaluateControls>;
    if (isScoringV2(scoringVersion)) {
      const inventoryFindings = inventoryEvidence({
        report: inventory,
        rules: loaded.inventoryRules,
        detectorStatuses,
      });
      evaluation = evaluateControls({
        controls: loaded.controls,
        facts,
        mappings: loaded.mappings,
        detectorStatuses,
        findings: [...evidence, ...inventoryFindings],
        rulePackVersion: loaded.pack,
        scoringVersion,
      });
    } else {
      evaluation = evaluateControls({
        controls: loaded.controls,
        facts,
        mappings: loaded.mappings,
        detectorStatuses: buildDetectorStatuses(coverage),
        findings: evidence,
        rulePackVersion: loaded.pack,
        scoringVersion,
      });
    }

    await this.persistControlResults(scan, tx, loaded, ruleIds, evaluation.results, scoringVersion);

    const versioned = scoreScanVersioned({
      findings: scored,
      controls: loaded.controls,
      facts,
      coverage: coverageMode,
      sectionWeights: loaded.sectionWeights,
      grades: loaded.grades,
      scoringVersion,
      results: evaluation.results,
    });
    const v2 = 'evidenceCoverage' in versioned ? versioned : null;

    const resolved = [...lifecycle.keys()].filter(
      (fingerprint) => !currentFingerprints.has(fingerprint),
    ).length;
    const counts = {
      critical: versioned.counts.critical,
      high: versioned.counts.high,
      medium: versioned.counts.medium,
      low: versioned.counts.low,
      info: versioned.counts.info,
      total: versioned.counts.total,
    };

    return {
      score: versioned.score,
      grade: versioned.grade,
      sectionScores: versioned.sectionScores,
      counts,
      coverage: coverageMode,
      rulePackVersion: loaded.pack,
      scoringVersion,
      evidenceCoverage: v2?.evidenceCoverage ?? null,
      verdictCounts: v2?.verdictCounts ?? {},
      unknownControls: v2?.unknownControls ?? [],
      openGaps: v2?.openGaps ?? 0,
      gradeWithheldReason: v2?.gradeWithheldReason ?? null,
      consentGatingRatio,
      findings: { ...tally, resolved },
    };
  }

  /**
   * Recompute verdicts and score from persisted findings. Triage and rescore
   * both go through here so a status change cannot leave a stale FAIL behind.
   */
  async scorePersisted(
    scan: Scan,
    facts: RepoFacts,
    tx: Prisma.TransactionClient,
    attestationsByControl?: ReadonlyMap<string, readonly AttestationForEvaluator[]>,
  ) {
    const scoringVersion = scan.scoringVersion ?? LEGACY_SCORING_VERSION;
    const loaded = isScoringV2(scoringVersion) ? await this.pack.loadV2() : await this.pack.load();
    const inventory = inventoryFromFacts(scan.facts);
    const rows = await tx.scannerFinding.findMany({
      where: { scanId: scan.id },
      select: {
        controlCode: true,
        severity: true,
        status: true,
        kind: true,
        confidence: true,
        evidenceHash: true,
        filePath: true,
        lineStart: true,
        lineEnd: true,
        fingerprint: true,
        scanner: true,
        scannerRuleId: true,
      },
    });
    const findingsForScore: {
      controlCode: string | null;
      severity: Severity;
      status: FindingStatus;
    }[] = rows.map((row) => ({
      controlCode: row.controlCode,
      severity: row.severity as Severity,
      status: row.status as FindingStatus,
    }));
    // Only v2 carries an evidence-backed assessment. Legacy triage must keep
    // its original no-control-result-rewrite semantics.
    let results: readonly ControlResultLike[] | undefined;
    if (isScoringV2(scoringVersion)) {
      const evidence: ControlEvidence[] = rows.flatMap((row) =>
        row.controlCode === null
          ? []
          : [
              {
                controlCode: row.controlCode,
                kind: row.kind as ControlEvidence['kind'],
                scanner: row.scanner as Scanner,
                scannerRuleId: row.scannerRuleId,
                evidenceHash: row.evidenceHash,
                filePath: row.filePath,
                lineStart: row.lineStart,
                lineEnd: row.lineEnd,
                fingerprint: row.fingerprint,
                severity: row.severity as Severity,
                confidence: row.confidence as ControlEvidence['confidence'],
                status: row.status as FindingStatus,
              },
            ],
      );
      const detectorStatuses = {
        ...buildDetectorStatuses(coverageRecord(scan.coverage)),
        ...(inventory?.detectorStatuses ?? {}),
      };
      const inventoryFindings = inventoryEvidence({
        report: inventory,
        rules: loaded.inventoryRules,
        detectorStatuses,
      });
      results = evaluateControls({
        controls: loaded.controls,
        facts,
        mappings: loaded.mappings,
        detectorStatuses,
        findings: [...evidence, ...inventoryFindings],
        rulePackVersion: loaded.pack,
        scoringVersion,
        ...(attestationsByControl === undefined ? {} : { attestationsByControl }),
      }).results;
      const ruleIds = await this.ensureRules(loaded);
      await this.persistControlResults(scan, tx, loaded, ruleIds, results, scoringVersion);
    }

    const input: VersionedScoreInput = {
      findings: findingsForScore,
      controls: loaded.controls,
      facts,
      coverage: coverageFor(scan.coverage),
      sectionWeights: loaded.sectionWeights,
      grades: loaded.grades,
      scoringVersion,
      ...(results === undefined ? {} : { results }),
    };
    const result = scoreScanVersioned(input);
    return { loaded, result };
  }

  /**
   * Attestation writes are repository-scoped and must refresh every completed
   * v2 scan for that repository. Legacy scans remain untouched, and only the
   * key/answer/expiry fields reach the scorer — never the human note.
   */
  async rescoreRepository(
    orgId: string,
    repositoryId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const scans = await tx.scan.findMany({
      where: {
        orgId,
        repositoryId,
        status: 'completed',
        scoringVersion: SCORING_V2_VERSION,
      },
      orderBy: { completedAt: 'desc' },
    });
    if (scans.length === 0) return;

    const active = await tx.attestation.findMany({
      where: {
        orgId,
        repositoryId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { key: 'asc' },
    });
    const loadedV2 = await this.pack.loadV2();
    const attestationsByControl = new Map<string, AttestationForEvaluator[]>();
    for (const row of active) {
      const value: AttestationForEvaluator = {
        key: row.key,
        answer: row.answer,
        attestedAt: row.attestedAt.toISOString(),
        expiresAt: row.expiresAt?.toISOString() ?? null,
      };
      for (const control of loadedV2.attestationsByKey.get(row.key) ?? []) {
        const items = attestationsByControl.get(control.code) ?? [];
        items.push(value);
        attestationsByControl.set(control.code, items);
      }
    }

    for (const scan of scans) {
      const { result } = await this.scorePersisted(
        scan,
        factsFrom(scan.facts),
        tx,
        attestationsByControl,
      );
      await tx.scan.update({
        where: { id: scan.id },
        data: {
          score: result.score === null ? null : new Prisma.Decimal(result.score),
          grade: result.grade,
          sectionScores: result.sectionScores,
          counts: {
            critical: result.counts.critical,
            high: result.counts.high,
            medium: result.counts.medium,
            low: result.counts.low,
            info: result.counts.info,
            total: result.counts.total,
          },
          coverageStatus: result.coverage,
          ...scanAssessmentUpdate(result),
        },
      });
      await tx.scanEvent.create({
        data: {
          scanId: scan.id,
          orgId,
          type: 'score_recomputed',
          payload: {
            score: result.score,
            grade: result.grade,
            coverage: result.coverage,
            ...assessmentEventFields(result),
          },
        },
      });
    }
  }

  private async persistControlResults(
    scan: Scan,
    tx: Prisma.TransactionClient,
    loaded: LoadedRulePack,
    ruleIds: Map<string, string>,
    results: readonly ControlResultLike[],
    scoringVersion: string,
  ): Promise<void> {
    for (const controlResult of results) {
      const controlId = ruleIds.get(controlResult.controlCode);
      if (!controlId) {
        throw new Error(`Missing persisted rule for ${controlResult.controlCode}`);
      }
      await tx.controlResult.upsert({
        where: {
          scanId_controlId: { scanId: scan.id, controlId },
        },
        create: {
          orgId: scan.orgId,
          scanId: scan.id,
          controlId,
          controlCode: controlResult.controlCode,
          verdict: controlResult.verdict,
          reasonCode: controlResult.reasonCode,
          confidence: controlResult.confidence,
          evidence: controlResult.evidence as unknown as Prisma.InputJsonValue,
          rulePackVersion: loaded.pack,
          scoringVersion,
        },
        update: {
          verdict: controlResult.verdict,
          reasonCode: controlResult.reasonCode,
          confidence: controlResult.confidence,
          evidence: controlResult.evidence as unknown as Prisma.InputJsonValue,
          rulePackVersion: loaded.pack,
          scoringVersion,
        },
      });
    }
  }

  /**
   * P4-03 materialisation: the signed pack is the source of truth, and these
   * rows exist so findings can hold a foreign key and the UI can query by
   * section. Idempotent, and cached per process after the first success.
   */
  private ensureRules(loaded: LoadedRulePack): Promise<Map<string, string>> {
    if (!this.persisted) {
      const pending = this.prisma.$transaction(async (tx) => {
        const ids = new Map<string, string>();
        for (const control of loaded.controls) {
          const rule = await tx.dpdpaRule.upsert({
            where: { code: control.code },
            create: { code: control.code, ...ruleRow(control, loaded.pack) },
            update: ruleRow(control, loaded.pack),
          });
          ids.set(control.code, rule.id);
        }
        for (const mapping of loaded.mappings) {
          const dpdpaRuleId = ids.get(mapping.controlCode);
          if (!dpdpaRuleId || !isStoredScanner(mapping.scanner)) continue;
          await tx.ruleMapping.upsert({
            where: {
              scanner_scannerRuleId_scannerRuleVersion_dpdpaRuleId: {
                scanner: mapping.scanner,
                scannerRuleId: mapping.ruleId,
                scannerRuleVersion: mapping.scannerRuleVersion,
                dpdpaRuleId,
              },
            },
            create: { ...mappingRow(mapping, dpdpaRuleId, mapping.scanner) },
            update: mappingRow(mapping, dpdpaRuleId, mapping.scanner),
          });
        }
        return ids;
      });
      // Only cache a successful materialisation. A transient DB error must not
      // poison the cache and break every later scan until the process restarts.
      pending.catch(() => {
        if (this.persisted === pending) this.persisted = undefined;
      });
      this.persisted = pending;
    }
    return this.persisted;
  }

  private async previousLifecycle(
    scan: Scan,
    tx: Prisma.TransactionClient,
  ): Promise<Map<string, Lifecycle>> {
    const previous = await tx.scan.findFirst({
      where: {
        orgId: scan.orgId,
        repositoryId: scan.repositoryId,
        status: 'completed',
        id: { not: scan.id },
      },
      orderBy: { completedAt: 'desc' },
      select: { id: true },
    });
    const lifecycle = new Map<string, Lifecycle>();
    if (!previous) return lifecycle;

    const rows = await tx.scannerFinding.findMany({
      where: { scanId: previous.id },
      select: { fingerprint: true, status: true, firstSeenAt: true },
    });
    for (const row of rows) {
      lifecycle.set(row.fingerprint, {
        status: row.status as FindingStatus,
        isNew: false,
        firstSeenAt: row.firstSeenAt,
      });
    }
    return lifecycle;
  }
}

function kindFor(finding: MappedFinding): 'violation' | 'unverified' {
  return finding.controlCode === null ? 'unverified' : 'violation';
}

/**
 * rules.md §9.5: any non-completed scanner makes the scan partial. A scan with
 * no recorded scanner status cannot attest that coverage was complete, so it is
 * treated as partial and the grade is withheld.
 */
export function coverageFor(coverage: unknown): 'full' | 'partial' {
  if (coverage === null || typeof coverage !== 'object') return 'partial';
  const values = Object.values(coverage as Record<string, unknown>);
  if (values.length === 0) return 'partial';
  return values.every((value) => value === 'completed') ? 'full' : 'partial';
}

function inventoryFromFacts(value: unknown): InventoryReportLike | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const inventory = (value as Record<string, unknown>).inventory;
  if (inventory === null || typeof inventory !== 'object' || Array.isArray(inventory)) {
    return undefined;
  }
  const report = inventory as Partial<InventoryReportLike>;
  if (
    report.inventoryVersion !== 'inventory-1.0.0' &&
    report.inventoryVersion !== 'inventory-1.1.0'
  )
    return undefined;
  return report as InventoryReportLike;
}

function coverageRecord(value: unknown): Record<string, string> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  );
}

function asRecord(value: Prisma.JsonValue): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function ruleRow(control: Control, pack: string) {
  return {
    section: control.section,
    title: control.title,
    summary: control.summary,
    obligation: control.obligation,
    legalReference: control.legalReference,
    severity: control.severity,
    weight: new Prisma.Decimal(control.weight),
    appliesWhen: control.appliesWhen as Prisma.InputJsonValue,
    remediationGuidance: control.remediation,
    version: pack,
    isActive: true,
  };
}

function isStoredScanner(name: DetectorName): name is Scanner {
  return name === 'semgrep' || name === 'checkov' || name === 'gitleaks';
}

function mappingRow(mapping: Mapping, dpdpaRuleId: string, scanner: Scanner) {
  return {
    dpdpaRuleId,
    scanner,
    scannerRuleId: mapping.ruleId,
    scannerRuleVersion: mapping.scannerRuleVersion,
    confidence: mapping.confidence,
    rationale: mapping.rationale,
    remediationTemplate: mapping.remediationTemplate,
    isActive: true,
  };
}
