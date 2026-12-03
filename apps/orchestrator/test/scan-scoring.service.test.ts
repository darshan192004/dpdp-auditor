import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Prisma, Scan } from '@prisma/client';
import { loadRulePack, type LoadedRulePack } from '../src/modules/rule-pack/rule-pack.loader.js';
import { loadRulePackV2 } from '../src/modules/rule-pack/rule-pack-v2.loader.js';
import type { RulePackService } from '../src/modules/rule-pack/rule-pack.service.js';
import type { InventoryReportLike } from '../src/modules/scoring/inventory-evidence.js';
import { coverageFor, ScanScoringService } from '../src/modules/scoring/scan-scoring.service.js';
import { scoreScan } from '../src/modules/scoring/scoring.engine.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';
import type { FeatureFlagsService } from '../src/modules/feature-flags/feature-flags.service.js';

const PACK_DIR = fileURLToPath(new URL('../../../packages/rule-packs', import.meta.url));
const V2_PACK_DIR = resolve(PACK_DIR, 'v2');
let defaultV2Pack: LoadedRulePack;
let v2Pack: LoadedRulePack;
const SCAN_ID = '88888888-8888-4888-8888-888888888888';
const PREV_ID = '99999999-9999-4999-8999-999999999999';
const ORG_ID = '11111111-1111-4111-8111-111111111111';
const REPO_ID = '55555555-5555-4555-8555-555555555555';

const FACTS = {
  languages: ['python', 'typescript'],
  frameworks: ['django'],
  resourceTypes: ['aws_s3_bucket'],
};

interface Row {
  id: string;
  scanId: string;
  orgId: string;
  scanner: 'semgrep' | 'checkov' | 'gitleaks';
  scannerRuleId: string;
  scannerRuleVersion: string | null;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  filePath: string | null;
  lineStart: number | null;
  lineEnd: number | null;
  message: string;
  evidenceRedacted: string | null;
  evidenceHash: string | null;
  fingerprint: string;
  status: string;
  kind: 'violation' | 'missing_control' | 'weak_control' | 'positive' | 'unverified';
  confidence: 'inferred' | 'direct';
  isNew: boolean;
  firstSeenAt: Date;
  context: Record<string, unknown>;
}

function row(overrides: Partial<Row> = {}): Row {
  return {
    id: 'f1',
    scanId: SCAN_ID,
    orgId: ORG_ID,
    scanner: 'checkov',
    scannerRuleId: 'CKV_AWS_19',
    scannerRuleVersion: '3.2.334',
    severity: 'medium',
    filePath: 'infra/storage.tf',
    lineStart: 14,
    lineEnd: 28,
    message: 'S3 bucket is unencrypted',
    evidenceRedacted: null,
    evidenceHash: 'sha256:abc',
    fingerprint: 'fpt_1',
    status: 'open',
    kind: 'violation',
    confidence: 'direct',
    isNew: true,
    firstSeenAt: new Date('2026-11-01T00:00:00.000Z'),
    context: { resourceType: 'aws_s3_bucket' },
    ...overrides,
  };
}

function scan(overrides: Partial<Scan> = {}): Scan {
  return {
    id: SCAN_ID,
    orgId: ORG_ID,
    repositoryId: REPO_ID,
    requestedBy: null,
    apiKeyId: null,
    trigger: 'manual',
    status: 'mapping',
    ref: 'main',
    commitSha: null,
    scannerVersions: {},
    rulePackVersion: null,
    scoringVersion: null,
    score: null,
    grade: null,
    sectionScores: {},
    counts: {},
    coverage: { semgrep: 'completed', checkov: 'completed', gitleaks: 'completed' },
    coverageStatus: null,
    facts: {},
    evidenceCoverage: null,
    verdictCounts: {},
    unknownControls: [],
    gradeWithheldReason: null,
    inventoryVersion: null,
    inventoryStatus: null,
    consentGatingRatio: null,
    errorCode: null,
    errorMessage: null,
    idempotencyKey: null,
    idempotencyHash: null,
    jobName: null,
    secretName: null,
    queuedAt: new Date('2026-11-12T00:00:00.000Z'),
    startedAt: null,
    completedAt: null,
    durationMs: null,
    createdAt: new Date('2026-11-12T00:00:00.000Z'),
    updatedAt: new Date('2026-11-12T00:00:00.000Z'),
    ...overrides,
  };
}

function make(previous: Row[] | null = null, current: Row[] = [row()]) {
  v2Pack = defaultV2Pack;
  const updates: { id: string; data: Record<string, unknown> }[] = [];
  const creates: Record<string, unknown>[] = [];
  const controlResults: Record<string, unknown>[] = [];
  const flags = {
    isEnabled: vi.fn().mockReturnValue(false),
  };
  const tx = {
    scan: {
      findFirst: vi.fn().mockResolvedValue(previous === null ? null : { id: PREV_ID }),
    },
    scannerFinding: {
      findMany: vi.fn(async ({ where }: { where: { scanId: string } }) =>
        where.scanId === PREV_ID ? previous : current,
      ),
      update: vi.fn(
        async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
          updates.push({ id: where.id, data });
          return { ...data, id: where.id };
        },
      ),
      create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => {
        creates.push(data);
        return { ...data, id: `f${creates.length + 1}` };
      }),
      delete: vi.fn().mockResolvedValue({}),
    },
    dpdpaRule: {
      upsert: vi.fn(async ({ create }: { create: { code: string } }) => ({
        id: `rule-${create.code}`,
      })),
    },
    ruleMapping: { upsert: vi.fn().mockResolvedValue({}) },
    controlResult: {
      findMany: vi.fn().mockResolvedValue([]),
      upsert: vi.fn(async ({ create }: { create: Record<string, unknown> }) => {
        controlResults.push(create);
        return { ...create, id: `control-${controlResults.length}` };
      }),
    },
  };
  const prisma = {
    $transaction: vi.fn(async (fn: (client: unknown) => Promise<unknown>) => fn(tx)),
  };
  let pack: LoadedRulePack;
  const packService = {
    load: async () => pack,
    loadV2: async () => v2Pack,
  } as unknown as RulePackService;
  const service = new ScanScoringService(
    packService,
    prisma as unknown as PrismaService,
    flags as unknown as FeatureFlagsService,
  );
  return {
    service,
    tx,
    flags,
    updates,
    creates,
    controlResults,
    setPack: (loaded: LoadedRulePack) => {
      pack = loaded;
    },
    setV2Pack: (loaded: LoadedRulePack) => {
      v2Pack = loaded;
    },
  };
}

describe('ScanScoringService (P4-06, P4-10, P4-11)', () => {
  let pack: LoadedRulePack;

  beforeAll(async () => {
    pack = await loadRulePack(PACK_DIR);
    defaultV2Pack = await loadRulePackV2(V2_PACK_DIR);
  });

  it('persists one mapped finding with the control-suffixed fingerprint', async () => {
    const harness = make();
    harness.setPack(pack);

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { semgrep: 'completed', checkov: 'completed', gitleaks: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.updates[0]?.data).toMatchObject({
      controlCode: 'DPDPA-8.4-ENC-01',
      dpdpaRuleId: 'rule-DPDPA-8.4-ENC-01',
      fingerprint: 'fpt_1:DPDPA-8.4-ENC-01',
      severity: 'high',
      isNew: true,
    });
    expect(result.findings).toMatchObject({ mapped: 1, unmapped: 0, new: 1 });
    expect(result.rulePackVersion).toBe('dpdpa-2026.10.6');
    expect(result.scoringVersion).toBe('1.0.0');
    expect(result.coverage).toBe('full');
    expect(result.grade).not.toBeNull();
  });

  it('carries triage status and first-seen time from the previous scan', async () => {
    const harness = make([row({ fingerprint: 'fpt_1:DPDPA-8.4-ENC-01', status: 'accepted_risk' })]);
    harness.setPack(pack);

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { checkov: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.updates[0]?.data).toMatchObject({
      status: 'accepted_risk',
      isNew: false,
      firstSeenAt: new Date('2026-11-01T00:00:00.000Z'),
    });
    expect(result.findings).toMatchObject({ persistent: 1, new: 0 });
  });

  it('reopens a previously fixed finding', async () => {
    const harness = make([row({ fingerprint: 'fpt_1:DPDPA-8.4-ENC-01', status: 'fixed' })]);
    harness.setPack(pack);

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { checkov: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.updates[0]?.data).toMatchObject({ status: 'reopened', isNew: false });
    expect(result.findings).toMatchObject({ reopened: 1, resolved: 0 });
  });

  it('counts fingerprints that disappeared as resolved', async () => {
    const harness = make([
      row({ fingerprint: 'fpt_1:DPDPA-8.4-ENC-01' }),
      row({ id: 'f2', fingerprint: 'gone:DPDPA-6-CONSENT-01' }),
    ]);
    harness.setPack(pack);

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { checkov: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(result.findings.resolved).toBe(1);
  });

  it('creates an extra row per control on fan-out', async () => {
    const harness = make(null, [row({ scannerRuleId: 'dpdpa.fanout.test', scanner: 'semgrep' })]);
    harness.setPack({
      ...pack,
      mappings: [
        ...pack.mappings,
        {
          scanner: 'semgrep',
          ruleId: 'dpdpa.fanout.test',
          scannerRuleVersion: '*',
          controlCode: 'DPDPA-8.4-LOG-01',
          confidence: 'direct',
          rationale: 'test mapping',
          remediationTemplate: null,
        },
        {
          scanner: 'semgrep',
          ruleId: 'dpdpa.fanout.test',
          scannerRuleVersion: '*',
          controlCode: 'DPDPA-6-CONSENT-01',
          confidence: 'inferred',
          rationale: 'test mapping',
          remediationTemplate: null,
        },
      ],
    });

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { semgrep: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(result.findings.mapped).toBe(2);
    expect(harness.updates.length).toBe(1);
    expect(harness.creates.length).toBe(1);
    expect(harness.updates[0]?.data.fingerprint).toBe('fpt_1:DPDPA-8.4-LOG-01');
    expect(harness.creates[0]?.fingerprint).toBe('fpt_1:DPDPA-6-CONSENT-01');
  });

  it('keeps unmapped findings and reports them separately', async () => {
    const harness = make(null, [row({ scannerRuleId: 'UNKNOWN_RULE' })]);
    harness.setPack(pack);

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { checkov: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.updates[0]?.data).toMatchObject({ controlCode: null, dpdpaRuleId: null });
    expect(result.findings).toMatchObject({ mapped: 0, unmapped: 1 });
  });

  it('withholds the grade but keeps the provisional score on partial coverage', async () => {
    const harness = make();
    harness.setPack(pack);

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { semgrep: 'completed', checkov: 'timed_out' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(result.coverage).toBe('partial');
    expect(result.grade).toBeNull();
    expect(result.score).not.toBeNull();
  });

  it('materialises the pack once per process', async () => {
    const harness = make();
    harness.setPack(pack);
    const tx = harness.tx as unknown as Prisma.TransactionClient;

    await harness.service.mapAndScore(scan(), FACTS, { checkov: 'completed' }, tx);
    await harness.service.mapAndScore(scan(), FACTS, { checkov: 'completed' }, tx);

    expect(harness.tx.dpdpaRule.upsert).toHaveBeenCalledTimes(pack.controls.length);
    expect(harness.tx.ruleMapping.upsert).toHaveBeenCalledTimes(pack.mappings.length);
  });

  it('materialises the weight-0 advisory control without clamping it', async () => {
    const harness = make();
    harness.setPack(pack);

    await harness.service.mapAndScore(
      scan(),
      FACTS,
      { checkov: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    // DPDPA-12-ACCESS-01 is scored:false and carries weight 0. The signed pack
    // (rule-pack.schemas.ts) allows weight >= 0, so dpdpa_rules must too —
    // the migration relaxing the DB check is part of this contract.
    const advisory = pack.controls.find((control) => control.code === 'DPDPA-12-ACCESS-01');
    expect(advisory).toMatchObject({ scored: false, weight: 0 });
    const upsert = harness.tx.dpdpaRule.upsert as ReturnType<typeof vi.fn>;
    const call = upsert.mock.calls.find(
      (args: unknown[]) =>
        (args[0] as { create: { code: string } }).create.code === 'DPDPA-12-ACCESS-01',
    );
    expect(String(call?.[0].create.weight)).toBe('0');
  });

  it('recovers from a transient rule-materialisation failure instead of caching the rejection', async () => {
    const harness = make();
    harness.setPack(pack);
    const tx = harness.tx as unknown as Prisma.TransactionClient;
    const upsert = harness.tx.dpdpaRule.upsert as ReturnType<typeof vi.fn>;
    upsert.mockRejectedValueOnce(new Error('transient db error'));

    await expect(
      harness.service.mapAndScore(scan(), FACTS, { checkov: 'completed' }, tx),
    ).rejects.toThrow('transient db error');
    await expect(
      harness.service.mapAndScore(scan(), FACTS, { checkov: 'completed' }, tx),
    ).resolves.toBeDefined();
  });

  it('drops a fully suppressed finding and counts it (P4-19)', async () => {
    const harness = make(null, [
      row({
        scanner: 'gitleaks',
        scannerRuleId: 'aws-access-token',
        filePath: 'services/tests/fixtures/key.py',
        evidenceHash: 'sha256:abc',
        fingerprint: 'fpt_secret',
      }),
    ]);
    harness.setPack({
      ...pack,
      suppressions: [
        {
          id: 'fixture-keys',
          paths: ['**/tests/fixtures/**'],
          scanners: ['gitleaks'],
          controls: ['DPDPA-8.4-SECRET-01'],
          matchHashes: ['sha256:abc'],
          reason: 'A reviewed fake fixture key that cannot authenticate.',
          reviewedBy: 'security@example.com',
          expiresAt: '2027-01-01',
        },
      ],
    });

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { gitleaks: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.tx.scannerFinding.delete).toHaveBeenCalledWith({ where: { id: 'f1' } });
    expect(harness.updates).toHaveLength(0);
    expect(result.findings).toMatchObject({ mapped: 0, suppressed: 1 });
  });

  it('keeps a secret whose evidence hash is not suppressed', async () => {
    const harness = make(null, [
      row({
        scanner: 'gitleaks',
        scannerRuleId: 'aws-access-token',
        filePath: 'services/tests/fixtures/key.py',
        evidenceHash: 'sha256:other',
        fingerprint: 'fpt_secret',
      }),
    ]);
    harness.setPack({
      ...pack,
      suppressions: [
        {
          id: 'fixture-keys',
          paths: ['**/tests/fixtures/**'],
          scanners: ['gitleaks'],
          controls: ['DPDPA-8.4-SECRET-01'],
          matchHashes: ['sha256:abc'],
          reason: 'A reviewed fake fixture key that cannot authenticate.',
          reviewedBy: 'security@example.com',
          expiresAt: '2027-01-01',
        },
      ],
    });

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { gitleaks: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.updates).toHaveLength(1);
    expect(result.findings).toMatchObject({ mapped: 1, suppressed: 0 });
  });

  it('suppresses a non-secret finding by path alone', async () => {
    const harness = make(null, [row({ filePath: 'tests/fixtures/main.tf' })]);
    harness.setPack({
      ...pack,
      suppressions: [
        {
          id: 'generated-iac',
          paths: ['**/tests/fixtures/**'],
          scanners: ['checkov'],
          controls: ['DPDPA-8.4-ENC-01'],
          matchHashes: [],
          reason: 'Reviewed fixture that is not deployed anywhere.',
          reviewedBy: 'security@example.com',
          expiresAt: '2027-01-01',
        },
      ],
    });

    const result = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { checkov: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.tx.scannerFinding.delete).toHaveBeenCalled();
    expect(result.findings.suppressed).toBe(1);
  });

  it('uses scoring v2 and persists a FAIL control result when the flag is enabled', async () => {
    const harness = make(null, [
      row({
        scanner: 'gitleaks',
        scannerRuleId: 'generic-api-key',
        severity: 'high',
        evidenceHash: 'sha256:2389c7fb2b3b53c985eba440fc8f23bc38c62d4abe0b6f857dc698dd8468f876',
        fingerprint: 'fpt_secret',
      }),
    ]);
    harness.setPack(pack);
    // This Phase A assertion intentionally exercises v2 scoring with the v1
    // control catalogue; keep that scenario while the default v2 path changes.
    harness.setV2Pack(pack);
    harness.flags.isEnabled.mockImplementation((flag: string) => flag === 'dpdpa_readiness_v2');

    const scored = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { gitleaks: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(scored.scoringVersion).toBe('scoring-2.0.0');
    // The full dpdpa-2026.10.6 pack leaves most controls UNKNOWN with a single
    // cited secret, so v2 withholds the grade for insufficient evidence rather
    // than fabricating a letter grade.
    expect(scored.grade).toBeNull();
    expect(scored.gradeWithheldReason).toBe('insufficient_evidence');
    expect(scored.verdictCounts.FAIL).toBeGreaterThan(0);
    expect(harness.tx.controlResult.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          scanId_controlId: {
            scanId: SCAN_ID,
            controlId: 'rule-DPDPA-8.4-SECRET-01',
          },
        },
        create: expect.objectContaining({
          controlCode: 'DPDPA-8.4-SECRET-01',
          verdict: 'FAIL',
          reasonCode: 'cited_gap',
        }),
      }),
    );
  });

  it('scores a semgrep finding through the real v2 pack', async () => {
    const harness = make(null, [
      row({
        scanner: 'semgrep',
        scannerRuleId: 'dpdpa.v2.header.hsts-disabled',
        scannerRuleVersion: '1.95.0',
        severity: 'high',
        filePath: 'src/server.ts',
        fingerprint: 'fpt_hsts',
      }),
    ]);
    harness.setPack(pack);
    harness.flags.isEnabled.mockImplementation((flag: string) => flag === 'dpdpa_readiness_v2');

    const scored = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { semgrep: 'completed', checkov: 'failed', gitleaks: 'failed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.updates[0]?.data).toMatchObject({
      controlCode: 'DPDPA-8.4-HEADER-01',
      fingerprint: 'fpt_hsts:DPDPA-8.4-HEADER-01',
    });
    expect(scored.findings).toMatchObject({ mapped: 1, unmapped: 0 });
    expect(harness.tx.controlResult.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          controlCode: 'DPDPA-8.4-HEADER-01',
          verdict: 'FAIL',
          reasonCode: 'cited_gap',
        }),
      }),
    );
  });

  it('recomputes stale control results from triaged findings on scorePersisted', async () => {
    const harness = make(null, [
      row({
        scanner: 'gitleaks',
        scannerRuleId: 'generic-api-key',
        severity: 'high',
        fingerprint: 'fpt_secret',
        status: 'false_positive',
      }),
    ]);
    harness.setPack(pack);
    harness.setV2Pack(pack);
    harness.tx.controlResult.findMany.mockResolvedValue([
      {
        controlCode: 'DPDPA-8.4-SECRET-01',
        verdict: 'FAIL',
        reasonCode: 'cited_gap',
        confidence: 'direct',
        rulePackVersion: pack.pack,
        scoringVersion: 'scoring-2.0.0',
      },
    ]);

    const { result } = await harness.service.scorePersisted(
      scan({
        scoringVersion: 'scoring-2.0.0',
        coverage: { semgrep: 'completed', checkov: 'completed', gitleaks: 'completed' },
        coverageStatus: 'full',
      }),
      FACTS,
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.tx.controlResult.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          scanId_controlId: {
            scanId: SCAN_ID,
            controlId: 'rule-DPDPA-8.4-SECRET-01',
          },
        },
        create: expect.objectContaining({
          controlCode: 'DPDPA-8.4-SECRET-01',
          verdict: 'UNKNOWN',
          reasonCode: 'no_determinable_evidence',
        }),
        update: expect.objectContaining({
          verdict: 'UNKNOWN',
          reasonCode: 'no_determinable_evidence',
        }),
      }),
    );
    expect(result).toMatchObject({
      verdictCounts: { FAIL: 0 },
      openGaps: 0,
      counts: { total: 0, critical: 0, high: 0 },
    });
  });

  it('does not rewrite legacy control results on scorePersisted', async () => {
    const harness = make(null, [row()]);
    harness.setPack(pack);

    const { result } = await harness.service.scorePersisted(
      scan({ scoringVersion: '1.0.0' }),
      FACTS,
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(harness.tx.controlResult.upsert).not.toHaveBeenCalled();
    expect(result).not.toHaveProperty('evidenceCoverage');
  });

  it('keeps legacy score/grade and null evidence coverage when the flag is off', async () => {
    const harness = make(null, [
      row({
        scanner: 'gitleaks',
        scannerRuleId: 'generic-api-key',
        severity: 'high',
        evidenceHash: 'sha256:2389c7fb2b3b53c985eba440fc8f23bc38c62d4abe0b6f857dc698dd8468f876',
        fingerprint: 'fpt_secret',
      }),
    ]);
    harness.setPack(pack);
    // dpdpa_readiness_v2 is off: legacy engine runs unchanged.

    const scored = await harness.service.mapAndScore(
      scan(),
      FACTS,
      { gitleaks: 'completed' },
      harness.tx as unknown as Prisma.TransactionClient,
    );

    expect(scored.scoringVersion).toBe('1.0.0');
    expect(scored.evidenceCoverage).toBeNull();
    expect(scored.verdictCounts).toEqual({});
    expect(scored.unknownControls).toEqual([]);
    expect(scored.openGaps).toBe(0);
    expect(scored.gradeWithheldReason).toBeNull();
    expect(harness.flags.isEnabled).toHaveBeenCalledWith('dpdpa_readiness_v2', false);
    // Legacy engine is unchanged: identical output to a direct scoreScan call.
    const legacy = scoreScan({
      findings: [{ controlCode: 'DPDPA-8.4-SECRET-01', severity: 'critical', status: 'open' }],
      controls: pack.controls,
      facts: FACTS,
      coverage: 'full',
      sectionWeights: pack.sectionWeights,
      grades: pack.grades,
    });
    expect(scored.score).toBe(legacy.score);
    expect(scored.grade).toBe(legacy.grade);
    expect(scored.sectionScores).toEqual(legacy.sectionScores);
    expect(scored.counts).toEqual({
      critical: legacy.counts.critical,
      high: legacy.counts.high,
      medium: legacy.counts.medium,
      low: legacy.counts.low,
      info: legacy.counts.info,
      total: legacy.counts.total,
    });
  });

  it('uses the v2 pack and inventory evidence when the flag is enabled', async () => {
    const harness = make();
    harness.setPack(pack);
    harness.flags.isEnabled.mockImplementation((flag: string) => flag === 'dpdpa_readiness_v2');
    const inventory: InventoryReportLike = {
      inventoryVersion: 'inventory-1.0.0',
      facts: [
        {
          key: 'schema_scan',
          signals: [
            {
              detector: 'schema_scan',
              kind: 'config',
              path: 'model.py',
              line: 4,
              token: 'audit_log',
            },
          ],
          detectedAt: '2026-11-27T00:00:00Z',
        },
      ],
      signals: [],
      detectorStatuses: { schema_scan: 'completed' },
    };

    const scored = await harness.service.mapAndScore(
      scan({ coverage: {} }),
      FACTS,
      {},
      harness.tx as unknown as Prisma.TransactionClient,
      inventory,
    );

    expect(scored.rulePackVersion).toBe('dpdpa-2026.11.0');
    expect(scored.scoringVersion).toBe('scoring-2.0.0');
    const audits = harness.controlResults.filter((row) => row.verdict === 'PASS');
    expect(audits.some((row) => row.controlCode === 'DPDPA-8.4-MON-01')).toBe(true);
    expect(
      audits.some((row) =>
        (row.evidence as { scanner?: string }[]).some((ref) => ref.scanner === 'schema_scan'),
      ),
    ).toBe(true);
  });

  it('computes the consent-gating ratio from Phase C inventory evidence', async () => {
    const harness = make();
    harness.flags.isEnabled.mockImplementation((flag: string) => flag === 'dpdpa_readiness_v2');
    const inventory: InventoryReportLike = {
      inventoryVersion: 'inventory-1.0.0',
      facts: [
        {
          key: 'form_scan',
          signals: [
            {
              detector: 'form_scan',
              kind: 'field',
              path: 'src/signup.ts',
              line: 4,
              token: 'email',
            },
            {
              detector: 'form_scan',
              kind: 'field',
              path: 'src/contact.ts',
              line: 8,
              token: 'email',
            },
          ],
          detectedAt: '2026-11-27T00:00:00Z',
        },
        {
          key: 'cmp_scan',
          signals: [
            {
              detector: 'cmp_scan',
              kind: 'config',
              path: 'src/signup.ts',
              line: 2,
              token: 'consent_gate',
            },
          ],
          detectedAt: '2026-11-27T00:00:00Z',
        },
      ],
      signals: [],
      detectorStatuses: { form_scan: 'completed', cmp_scan: 'completed' },
    };

    const scored = await harness.service.mapAndScore(
      scan({ coverage: {} }),
      FACTS,
      {},
      harness.tx as unknown as Prisma.TransactionClient,
      inventory,
    );

    expect(scored.consentGatingRatio).toBe(0.5);
  });
});

describe('coverageFor', () => {
  it('is full when every reported scanner completed and partial otherwise', () => {
    expect(coverageFor({ semgrep: 'completed' })).toBe('full');
    expect(coverageFor({ semgrep: 'completed', gitleaks: 'timed_out' })).toBe('partial');
  });

  it('is partial when no scanner status was recorded', () => {
    expect(coverageFor({})).toBe('partial');
    expect(coverageFor(null)).toBe('partial');
  });
});
