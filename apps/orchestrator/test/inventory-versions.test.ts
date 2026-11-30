import { describe, expect, it } from 'vitest';

import { inventoryReportSchema } from '../src/modules/scans/scan.schemas.js';
import {
  inventoryEvidence,
  type InventoryReportLike,
} from '../src/modules/scoring/inventory-evidence.js';
import type { InventoryRule } from '../src/modules/rule-pack/rule-pack.loader.js';

const base = {
  facts: [],
  signals: [],
  detectorStatuses: { cookie_scan: 'completed' },
};

describe('inventory report versions', () => {
  it('accepts both supported versions', () => {
    for (const inventoryVersion of ['inventory-1.0.0', 'inventory-1.1.0']) {
      expect(inventoryReportSchema.safeParse({ ...base, inventoryVersion }).success).toBe(true);
    }
  });

  it('rejects an unknown version', () => {
    expect(
      inventoryReportSchema.safeParse({ ...base, inventoryVersion: 'inventory-9.9.9' }).success,
    ).toBe(false);
  });
});

describe('inventory 1.1.0 evidence', () => {
  const rules: InventoryRule[] = [
    {
      controlCode: 'DPDPA-8.4-MON-01',
      detector: 'schema_scan',
      token: 'audit_log',
      mode: 'absence',
      confidence: 'direct',
      pathHint: 'schema.py',
    },
  ];

  it('yields evidence for an existing need signal', () => {
    const report: InventoryReportLike = {
      inventoryVersion: 'inventory-1.1.0',
      facts: [],
      signals: [
        {
          detector: 'schema_scan',
          kind: 'field',
          path: 'model.py',
          line: 2,
          token: 'pii_field.email',
        },
      ],
      detectorStatuses: { schema_scan: 'completed' },
    };

    expect(
      inventoryEvidence({
        report,
        rules,
        detectorStatuses: { schema_scan: 'completed' },
      }),
    ).toEqual([
      expect.objectContaining({
        controlCode: 'DPDPA-8.4-MON-01',
        kind: 'missing_control',
        scanner: 'schema_scan',
        filePath: 'schema.py',
        confidence: 'direct',
      }),
    ]);
  });
});
