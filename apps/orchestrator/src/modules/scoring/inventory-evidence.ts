import { createHash } from 'node:crypto';

import { INVENTORY_VERSIONS, type DetectorStatus } from '@dpdpa/contracts';
import type { InventoryRule } from '../rule-pack/rule-pack.loader.js';
import type { ControlEvidence } from './control-evaluator.js';

export interface InventorySignalLike {
  detector: string;
  kind: string;
  path: string;
  line: number | null;
  token: string;
  count?: number | null | undefined;
}

export interface InventoryFactLike {
  key: string;
  signals: readonly InventorySignalLike[];
  detectedAt: string;
}

export interface InventoryReportLike {
  inventoryVersion: string;
  facts: readonly InventoryFactLike[];
  signals: readonly InventorySignalLike[];
  detectorStatuses: Readonly<Record<string, DetectorStatus>>;
}

export interface InventoryEvidenceInput {
  report: InventoryReportLike | undefined;
  rules: readonly InventoryRule[];
  detectorStatuses: Readonly<Record<string, DetectorStatus>>;
}

const SUPPORTED_INVENTORY_VERSIONS = new Set<string>(INVENTORY_VERSIONS);

const NEED_SCOPE: Record<string, ReadonlySet<string>> = {
  'sdk_init.': new Set(['sdk_init_scan']),
  'cookie.': new Set(['header_scan']),
  'cmp.': new Set(['form_scan']),
  'dependency.web': new Set(['dep_scan', 'cms_scan', 'header_scan']),
  'dependency.datastore': new Set(['dep_scan', 'region_scan']),
};

function isBaseNeedSignal(signal: InventorySignalLike): boolean {
  return (
    signal.token.startsWith('pii_field.') ||
    signal.token === 'consent_gate' ||
    signal.token === 'privacy_notice_link'
  );
}

function isNeedSignal(signal: InventorySignalLike): boolean {
  return (
    isBaseNeedSignal(signal) ||
    Object.keys(NEED_SCOPE).some((prefix) => signal.token.startsWith(prefix))
  );
}

function eligibleDetectors(signals: readonly InventorySignalLike[]): Set<string> {
  const detectors = new Set<string>();
  for (const signal of signals) {
    if (!isNeedSignal(signal)) continue;
    if (isBaseNeedSignal(signal)) {
      // Any data-principal-facing surface (PII field, consent gate, notice
      // link) makes a missing grievance/withdrawal mechanism a cited gap.
      detectors.add(signal.detector);
      detectors.add('mechanism_scan');
      continue;
    }
    // Prefix-scoped needs activate only the detectors named by NEED_SCOPE. Let
    // the signal's own detector through here and a future absence rule could
    // become reachable without a deliberate mapping entry.
    for (const [prefix, scoped] of Object.entries(NEED_SCOPE)) {
      if (signal.token.startsWith(prefix)) {
        for (const detector of scoped) detectors.add(detector);
      }
    }
  }
  return detectors;
}

/** Turns bounded inventory signals into evidence references, never source text. */
export function inventoryEvidence(input: InventoryEvidenceInput): ControlEvidence[] {
  const report = input.report;
  if (report === undefined || !SUPPORTED_INVENTORY_VERSIONS.has(report.inventoryVersion)) return [];

  const signals = dedupeSignals([
    ...report.signals,
    ...report.facts.flatMap((fact) => [...fact.signals]),
  ]);
  const needSignals = signals.filter(isBaseNeedSignal);
  const needDetectors = eligibleDetectors(signals);
  const seen = new Set<string>();
  const evidence: ControlEvidence[] = [];

  for (const rule of input.rules) {
    if (input.detectorStatuses[rule.detector] !== 'completed') continue;
    const key = `${rule.mode}|${rule.controlCode}|${rule.detector}|${rule.token}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const matches = signals.filter(
      (signal) => signal.detector === rule.detector && signal.token === rule.token,
    );
    if (rule.mode === 'violation' && matches.length > 0) {
      evidence.push(toFinding(rule, matches[0]!, 'violation'));
      continue;
    }
    if (rule.mode === 'positive' && matches.length > 0) {
      evidence.push(toFinding(rule, matches[0]!, 'positive'));
      continue;
    }
    if (rule.mode === 'absence' && matches.length > 0) {
      // A present safeguard is positive evidence; absence-mode rules only cite a
      // gap when the signal is missing.
      evidence.push(toFinding(rule, matches[0]!, 'positive'));
      continue;
    }
    const absenceRequired =
      needDetectors.has(rule.detector) ||
      // Artefact obligations (notice, backup) are repository-wide: any observed
      // personal-data need signal makes an absent artefact a cited gap, even
      // when the need came from a different detector.
      (rule.detector === 'artefact_scan' && needSignals.length > 0);
    if (rule.mode === 'absence' && matches.length === 0 && absenceRequired) {
      evidence.push(toMissingFinding(rule));
    }
  }
  const unique = new Map<string, ControlEvidence>();
  for (const finding of evidence) {
    const key = `${finding.controlCode}|${finding.kind}|${fingerprint(finding)}`;
    if (!unique.has(key)) unique.set(key, finding);
  }
  return [...unique.values()].sort((a, b) => fingerprint(a).localeCompare(fingerprint(b)));
}

function toFinding(
  rule: InventoryRule,
  signal: InventorySignalLike,
  kind: 'positive' | 'violation',
): ControlEvidence {
  const digest = createHash('sha256')
    .update(`${rule.detector}|${signal.path}|${signal.line}|${signal.token}`)
    .digest('hex');
  return {
    controlCode: rule.controlCode,
    kind,
    scanner: rule.detector,
    scannerRuleId: rule.token,
    evidenceHash: `sha256:${digest}`,
    filePath: signal.path,
    lineStart: signal.line,
    lineEnd: signal.line,
    fingerprint: `inv_${digest.slice(0, 24)}`,
    severity: 'medium',
    confidence: rule.confidence,
    status: 'open',
  };
}

function toMissingFinding(rule: InventoryRule): ControlEvidence {
  const path = rule.pathHint ?? 'repository';
  const digest = createHash('sha256')
    .update(`${rule.detector}|${path}|${rule.token}|absent`)
    .digest('hex');
  return {
    controlCode: rule.controlCode,
    kind: 'missing_control',
    scanner: rule.detector,
    scannerRuleId: rule.token,
    evidenceHash: `sha256:${digest}`,
    filePath: path,
    lineStart: null,
    lineEnd: null,
    fingerprint: `inv_${digest.slice(0, 24)}`,
    severity: 'medium',
    confidence: rule.confidence,
    status: 'open',
  };
}

export function dedupeSignals<T extends InventorySignalLike>(signals: readonly T[]): T[] {
  const seen = new Set<string>();
  return signals.filter((signal) => {
    const key = `${signal.detector}|${signal.path}|${signal.line ?? ''}|${signal.token}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Stored inventory signals, bounded to the flat-list cap. Scans completed
 * before the completion path flattened per-fact signals keep them only under
 * `facts[].signals`, so read models fall back to that shape.
 */
export function storedInventorySignals<T extends InventorySignalLike>(
  inventory: { signals?: readonly T[]; facts?: readonly { signals?: readonly T[] }[] } | undefined,
): T[] {
  const raw = inventory?.signals?.length
    ? inventory.signals
    : (inventory?.facts ?? []).flatMap((fact) => fact.signals ?? []);
  return dedupeSignals(raw).slice(0, 2000);
}

function fingerprint(finding: ControlEvidence): string {
  return finding.fingerprint ?? finding.evidenceHash ?? '';
}
