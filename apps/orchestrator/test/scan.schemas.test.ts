import { describe, expect, it } from 'vitest';

import {
  completeScanSchema,
  findingsBatchSchema,
  repoFactsSchema,
} from '../src/modules/scans/scan.schemas.js';

function finding(overrides: Record<string, unknown> = {}) {
  return {
    scannerRuleId: 'rule-1',
    severity: 'high',
    message: 'Personal data logged',
    fingerprint: 'fpt_1',
    ...overrides,
  };
}

function batch(scanner: 'semgrep' | 'gitleaks', overrides: Record<string, unknown> = {}) {
  return {
    batchId: 'bat_1',
    scanner,
    scannerVersion: '1.95.0',
    findings: [finding(overrides)],
  };
}

describe('repoFactsSchema', () => {
  it('accepts more than 500 distinct resource types without dropping them', () => {
    const resourceTypes = Array.from({ length: 501 }, (_, index) => `aws_resource_${index}`);

    const facts = repoFactsSchema.parse({
      languages: [],
      frameworks: [],
      resourceTypes,
    });

    expect(facts.resourceTypes).toEqual(resourceTypes);
  });
});

it('accepts a bounded inventory completion payload and rejects source-shaped fields', () => {
  const inventory = {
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

  const parsed = completeScanSchema.parse({
    scanners: [{ name: 'semgrep', status: 'completed', findings: 0 }],
    facts: { languages: [], frameworks: [], resourceTypes: [] },
    inventory,
  });
  expect(parsed.inventory).toEqual(inventory);

  expect(() =>
    completeScanSchema.parse({
      scanners: [{ name: 'semgrep', status: 'completed', findings: 0 }],
      inventory: { ...inventory, raw: 'CANARY_PHASE_C_DB_NEVER_EMIT' },
    }),
  ).toThrow();
});

describe('findingsBatchSchema boundary', () => {
  it('accepts allowlisted bounded context', () => {
    const parsed = findingsBatchSchema.parse(
      batch('semgrep', {
        context: {
          framework: 'django',
          language: 'python',
          resourceType: 'aws_s3_bucket',
          rationale: 'Logging personal data widens access.',
        },
      }),
    );

    expect(parsed.findings[0]?.context).toEqual({
      framework: 'django',
      language: 'python',
      resourceType: 'aws_s3_bucket',
      rationale: 'Logging personal data widens access.',
    });
  });

  it.each(['snippet', 'content', 'raw', 'match', 'blob'])(
    'rejects the source-shaped context key %s',
    (key) => {
      expect(() =>
        findingsBatchSchema.parse(batch('semgrep', { context: { [key]: 'source text' } })),
      ).toThrow();
    },
  );

  it('rejects nested or oversized context values', () => {
    expect(() =>
      findingsBatchSchema.parse(batch('semgrep', { context: { framework: { raw: 'nested' } } })),
    ).toThrow();
    expect(() =>
      findingsBatchSchema.parse(batch('semgrep', { context: { language: 'x'.repeat(201) } })),
    ).toThrow();
  });

  it('rejects redacted evidence from secret scanners only', () => {
    expect(() =>
      findingsBatchSchema.parse(batch('gitleaks', { evidenceRedacted: 'key=****' })),
    ).toThrow();
    expect(() =>
      findingsBatchSchema.parse(batch('semgrep', { evidenceRedacted: 'logger.info("****")' })),
    ).not.toThrow();
  });
});
