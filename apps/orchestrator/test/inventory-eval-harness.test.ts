import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { goldenManifestSchema, type GoldenManifest } from '@dpdpa/contracts';

import { loadRulePackV2 } from '../src/modules/rule-pack/rule-pack-v2.loader.js';
import {
  buildDetectorStatuses,
  evaluateControls,
} from '../src/modules/scoring/control-evaluator.js';
import { inventoryEvidence } from '../src/modules/scoring/inventory-evidence.js';

const REPO = resolve(__dirname, '../../..');
const PY_SRC = join(REPO, 'apps/scan-runner/src');
const PACK_DIR = join(REPO, 'packages/rule-packs/v2');
const FIXTURES = join(REPO, 'tests/golden-repos');
const CANARY = 'CANARY_INVENTORY_EVAL_NEVER_EMIT';
const INVENTORY_DETECTORS = [
  'schema_scan',
  'form_scan',
  'mechanism_scan',
  'artefact_scan',
  'dep_scan',
  'sdk_init_scan',
  'region_scan',
  'pii_literal_scan',
  'cookie_scan',
  'cmp_scan',
  'header_scan',
  'cms_scan',
] as const;

/**
 * Minimum non-zero signals each detector must emit somewhere in the labeled
 * corpus. A detector that only ever completes without emitting a token is
 * untested, not covered.
 */
const DETECTOR_SIGNAL_FLOORS: Record<(typeof INVENTORY_DETECTORS)[number], number> = {
  schema_scan: 1,
  form_scan: 1,
  mechanism_scan: 1,
  artefact_scan: 1,
  dep_scan: 1,
  sdk_init_scan: 1,
  region_scan: 1,
  pii_literal_scan: 1,
  cookie_scan: 1,
  cmp_scan: 1,
  header_scan: 1,
  cms_scan: 1,
};

const ANALYZE_SCRIPT = `
import json
import sys
from pathlib import Path
from scan_runner.dpdp_inventory import analyze_repo
print(json.dumps(analyze_repo(Path(sys.argv[1]), deadline_s=60), sort_keys=True))
`;

interface EvaluatedFixture {
  name: string;
  manifest: GoldenManifest;
  verdicts: Map<string, { verdict: string; reasonCode: string | null }>;
  detectorStatuses: Record<string, string>;
  signalCounts: Record<string, number>;
}

function runAnalyzer(name: string): unknown {
  const raw = execFileSync('python3', ['-c', ANALYZE_SCRIPT, join(FIXTURES, name)], {
    cwd: REPO,
    env: { ...process.env, PYTHONPATH: PY_SRC },
    encoding: 'utf8',
  });
  expect(raw).not.toContain(CANARY);
  return JSON.parse(raw) as unknown;
}

function fixtureNames(): string[] {
  return readdirSync(FIXTURES)
    .filter((name) => existsSync(join(FIXTURES, name, 'manifest.yaml')))
    .filter((name) => {
      const manifest = parse(readFileSync(join(FIXTURES, name, 'manifest.yaml'), 'utf8')) as {
        expectedVerdicts?: unknown;
      };
      return Array.isArray(manifest.expectedVerdicts) && manifest.expectedVerdicts.length > 0;
    })
    .sort();
}

async function evaluateFixture(name: string): Promise<EvaluatedFixture> {
  const manifest = goldenManifestSchema.parse(
    parse(readFileSync(join(FIXTURES, name, 'manifest.yaml'), 'utf8')),
  );
  const loaded = await loadRulePackV2(PACK_DIR);
  const detectorStatuses = buildDetectorStatuses({
    semgrep: 'completed',
    checkov: 'completed',
    gitleaks: 'completed',
  });
  const report = runAnalyzer(name) as unknown as Parameters<typeof inventoryEvidence>[0]['report'];
  Object.assign(detectorStatuses, report?.detectorStatuses ?? {});
  const evaluation = evaluateControls({
    controls: loaded.controls,
    facts: { languages: manifest.languages, frameworks: [], resourceTypes: [] },
    mappings: loaded.mappings,
    detectorStatuses,
    findings: inventoryEvidence({
      report,
      rules: loaded.inventoryRules,
      detectorStatuses,
    }),
    rulePackVersion: loaded.pack,
    scoringVersion: '2.0.0',
  });
  const verdicts = new Map(
    [...evaluation.byControl.entries()].map(([code, result]) => [
      code,
      { verdict: result.verdict, reasonCode: result.reasonCode ?? null },
    ]),
  );
  const signalCounts: Record<string, number> = {};
  for (const signal of report?.signals ?? []) {
    signalCounts[signal.detector] = (signalCounts[signal.detector] ?? 0) + 1;
  }
  return {
    name,
    manifest,
    verdicts,
    detectorStatuses: report?.detectorStatuses ?? {},
    signalCounts,
  };
}

function isGap(verdict: string): boolean {
  return verdict === 'FAIL' || verdict === 'PARTIAL';
}

describe('inventory eval harness', () => {
  it('matches every labeled verdict and keeps gap precision/recall at 1', async () => {
    const names = fixtureNames();
    expect(names.length).toBeGreaterThanOrEqual(4);
    const fixtures = await Promise.all(names.map(evaluateFixture));

    let labeled = 0;
    let correct = 0;
    let truePositive = 0;
    let falsePositive = 0;
    let falseNegative = 0;
    const reasonDrift: string[] = [];

    for (const fixture of fixtures) {
      for (const expected of fixture.manifest.expectedVerdicts ?? []) {
        labeled += 1;
        const actual = fixture.verdicts.get(expected.controlCode);
        expect(actual, `${fixture.name}: missing ${expected.controlCode}`).toBeDefined();
        if (actual?.verdict === expected.verdict) correct += 1;
        else {
          reasonDrift.push(
            `${fixture.name}:${expected.controlCode} expected ${expected.verdict} got ${actual?.verdict}`,
          );
        }
        if (expected.reasonCode !== undefined) {
          expect(actual?.reasonCode, `${fixture.name}:${expected.controlCode}`).toBe(
            expected.reasonCode,
          );
        }
        const expectedGap = isGap(expected.verdict);
        const actualGap = isGap(actual?.verdict ?? 'UNKNOWN');
        if (expectedGap && actualGap) truePositive += 1;
        else if (!expectedGap && actualGap) falsePositive += 1;
        else if (expectedGap && !actualGap) falseNegative += 1;
      }
    }

    const precision = truePositive / Math.max(1, truePositive + falsePositive);
    const recall = truePositive / Math.max(1, truePositive + falseNegative);
    const accuracy = correct / Math.max(1, labeled);

    expect(reasonDrift).toEqual([]);
    expect(accuracy).toBe(1);
    expect(precision).toBe(1);
    expect(recall).toBe(1);

    // Every declared inventory detector must run to completion at least once.
    const completed = new Set<string>();
    const observedSignalsCount = new Map<string, number>();
    for (const fixture of fixtures) {
      for (const [detector, status] of Object.entries(fixture.detectorStatuses)) {
        if (status === 'completed') completed.add(detector);
      }
      for (const [detector, count] of Object.entries(fixture.signalCounts)) {
        observedSignalsCount.set(detector, (observedSignalsCount.get(detector) ?? 0) + count);
      }
    }
    expect([...INVENTORY_DETECTORS].filter((detector) => !completed.has(detector))).toEqual([]);
    for (const [detector, floor] of Object.entries(DETECTOR_SIGNAL_FLOORS)) {
      expect(
        observedSignalsCount.get(detector) ?? 0,
        `${detector} emitted fewer than ${floor} signals across the labeled corpus`,
      ).toBeGreaterThanOrEqual(floor);
    }
  });

  it('is deterministic across repeated analyzer runs', async () => {
    const first = await evaluateFixture('fx-web-surface');
    const second = await evaluateFixture('fx-web-surface');
    expect([...second.verdicts.entries()]).toEqual([...first.verdicts.entries()]);
    expect(second.signalCounts).toEqual(first.signalCounts);
  });
});
