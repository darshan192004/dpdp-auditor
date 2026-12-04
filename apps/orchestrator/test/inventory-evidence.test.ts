import { describe, expect, it } from 'vitest';

import {
  inventoryEvidence,
  type InventoryReportLike,
} from '../src/modules/scoring/inventory-evidence.js';
import type { InventoryRule } from '../src/modules/rule-pack/rule-pack.loader.js';

const rules: InventoryRule[] = [
  {
    controlCode: 'DPDPA-8.4-MON-01',
    detector: 'schema_scan',
    token: 'audit_log',
    mode: 'absence',
    confidence: 'direct',
    pathHint: 'schema.py',
  },
  {
    controlCode: 'DPDPA-6-CONSENT-GATE-01',
    detector: 'form_scan',
    token: 'consent_gate',
    mode: 'positive',
    confidence: 'direct',
  },
];

function report(signals: InventoryReportLike['signals']): InventoryReportLike {
  return {
    inventoryVersion: 'inventory-1.0.0',
    facts: [{ key: 'schema_scan', signals, detectedAt: '2026-11-27T00:00:00Z' }],
    signals,
    detectorStatuses: { schema_scan: 'completed', form_scan: 'completed' },
  };
}

describe('inventoryEvidence', () => {
  it('emits positive findings only for observed allowlisted tokens', () => {
    const evidence = inventoryEvidence({
      report: report([
        {
          detector: 'form_scan',
          kind: 'config',
          path: 'app.js',
          line: 1,
          token: 'consent_gate',
        },
      ]),
      rules,
      detectorStatuses: { schema_scan: 'completed', form_scan: 'completed' },
    });

    expect(evidence).toEqual([
      expect.objectContaining({
        controlCode: 'DPDPA-6-CONSENT-GATE-01',
        kind: 'positive',
        scanner: 'form_scan',
        scannerRuleId: 'consent_gate',
        confidence: 'direct',
      }),
    ]);
  });

  it('emits missing_control only when a need signal exists', () => {
    const withNeed = report([
      {
        detector: 'schema_scan',
        kind: 'field',
        path: 'model.py',
        line: 2,
        token: 'pii_field.email',
      },
    ]);
    const withoutNeed = report([]);
    const statuses = { schema_scan: 'completed', form_scan: 'completed' } as const;

    expect(inventoryEvidence({ report: withNeed, rules, detectorStatuses: statuses })).toEqual([
      expect.objectContaining({
        controlCode: 'DPDPA-8.4-MON-01',
        kind: 'missing_control',
        scanner: 'schema_scan',
        filePath: 'schema.py',
        confidence: 'direct',
      }),
    ]);
    expect(inventoryEvidence({ report: withoutNeed, rules, detectorStatuses: statuses })).toEqual(
      [],
    );
  });

  it('emits nothing when the required detector did not complete', () => {
    const evidence = inventoryEvidence({
      report: report([]),
      rules,
      detectorStatuses: { schema_scan: 'skipped', form_scan: 'completed' },
    });

    expect(evidence).toEqual([]);
  });

  const needRules: InventoryRule[] = [
    {
      controlCode: 'DPDPA-6-SDK-01',
      detector: 'sdk_init_scan',
      token: 'sdk_purpose',
      mode: 'absence',
      confidence: 'inferred',
    },
    {
      controlCode: 'DPDPA-8.4-SESSION-01',
      detector: 'header_scan',
      token: 'session_secure',
      mode: 'absence',
      confidence: 'inferred',
    },
    {
      controlCode: 'DPDPA-6-CONSENT-GATE-01',
      detector: 'form_scan',
      token: 'consent_gate',
      mode: 'absence',
      confidence: 'direct',
      pathHint: 'app.js',
    },
    {
      controlCode: 'DPDPA-13-GRIEVANCE-01',
      detector: 'mechanism_scan',
      token: 'grievance_form',
      mode: 'absence',
      confidence: 'inferred',
    },
  ];

  function needReport(token: string, detector: string): InventoryReportLike {
    return {
      inventoryVersion: 'inventory-1.1.0',
      facts: [{ key: detector, signals: [], detectedAt: '2026-11-30T00:00:00Z' }],
      signals: [
        {
          detector,
          kind: 'config',
          path: 'app.js',
          line: 1,
          token,
        },
      ],
      detectorStatuses: {
        sdk_init_scan: 'completed',
        header_scan: 'completed',
        form_scan: 'completed',
      },
    };
  }

  it('maps each new need prefix to only its eligible absence rule', () => {
    const cases: Array<[string, string, string]> = [
      ['sdk_init.google_analytics', 'sdk_init_scan', 'DPDPA-6-SDK-01'],
      ['cookie.google_analytics', 'cookie_scan', 'DPDPA-8.4-SESSION-01'],
      ['cmp.consent_action', 'cmp_scan', 'DPDPA-6-CONSENT-GATE-01'],
    ];
    for (const [token, detector, controlCode] of cases) {
      const evidence = inventoryEvidence({
        report: needReport(token, detector),
        rules: needRules,
        detectorStatuses: {
          sdk_init_scan: 'completed',
          header_scan: 'completed',
          form_scan: 'completed',
        },
      });
      expect(evidence.map((item) => item.controlCode)).toEqual([controlCode]);
    }
  });

  it('cites a missing grievance mechanism when a data-principal surface exists', () => {
    const evidence = inventoryEvidence({
      report: needReport('consent_gate', 'form_scan'),
      rules: needRules,
      detectorStatuses: {
        sdk_init_scan: 'completed',
        header_scan: 'completed',
        form_scan: 'completed',
        mechanism_scan: 'completed',
      },
    });
    expect(new Set(evidence.map((item) => item.controlCode))).toEqual(
      new Set(['DPDPA-6-CONSENT-GATE-01', 'DPDPA-13-GRIEVANCE-01']),
    );
    expect(evidence.find((item) => item.controlCode === 'DPDPA-13-GRIEVANCE-01')?.kind).toBe(
      'missing_control',
    );
  });

  it('does not cite a grievance gap when the mechanism scan did not complete', () => {
    const evidence = inventoryEvidence({
      report: needReport('consent_gate', 'form_scan'),
      rules: needRules,
      detectorStatuses: {
        sdk_init_scan: 'completed',
        header_scan: 'completed',
        form_scan: 'completed',
        mechanism_scan: 'failed',
      },
    });
    expect(evidence.map((item) => item.controlCode)).not.toContain('DPDPA-13-GRIEVANCE-01');
  });

  it('does not let new need tokens satisfy a positive rule', () => {
    const positiveCmpRules: InventoryRule[] = [
      {
        controlCode: 'DPDPA-6-CONSENT-GATE-01',
        detector: 'cmp_scan',
        token: 'consent_gate',
        mode: 'positive',
        confidence: 'direct',
      },
    ];
    const evidence = inventoryEvidence({
      report: needReport('cmp.consent_action', 'cmp_scan'),
      rules: positiveCmpRules,
      detectorStatuses: { cmp_scan: 'completed' },
    });
    expect(evidence.some((item) => item.kind === 'positive')).toBe(false);
  });

  const scopeRules: InventoryRule[] = [
    {
      controlCode: 'DPDPA-8.4-SESSION-01',
      detector: 'header_scan',
      token: 'session_secure',
      mode: 'absence',
      confidence: 'inferred',
    },
    {
      controlCode: 'DPDPA-8.4-BACKUP-01',
      detector: 'artefact_scan',
      token: 'backup_policy',
      mode: 'absence',
      confidence: 'direct',
      pathHint: 'backup-policy.md',
    },
  ];

  it('does not let new need prefixes activate artefact absence rules', () => {
    const evidence = inventoryEvidence({
      report: needReport('cookie.google_analytics', 'cookie_scan'),
      rules: scopeRules,
      detectorStatuses: {
        cookie_scan: 'completed',
        header_scan: 'completed',
        artefact_scan: 'completed',
      },
    });
    expect(evidence).toEqual([
      expect.objectContaining({
        controlCode: 'DPDPA-8.4-SESSION-01',
        kind: 'missing_control',
        scanner: 'header_scan',
        scannerRuleId: 'session_secure',
      }),
    ]);
    expect(evidence.some((item) => item.controlCode === 'DPDPA-8.4-BACKUP-01')).toBe(false);
  });

  it("does not activate an absence rule from a prefix signal's own detector", () => {
    const ownDetectorRules: InventoryRule[] = [
      {
        controlCode: 'DPDPA-8.4-COOKIE-01',
        detector: 'cookie_scan',
        token: 'cookie_notice',
        mode: 'absence',
        confidence: 'inferred',
      },
    ];
    const evidence = inventoryEvidence({
      report: needReport('cookie.google_analytics', 'cookie_scan'),
      rules: ownDetectorRules,
      detectorStatuses: { cookie_scan: 'completed' },
    });
    expect(evidence).toEqual([]);
  });

  it('credits a present absence-mode safeguard as positive evidence', () => {
    const absenceRules: InventoryRule[] = [
      {
        controlCode: 'DPDPA-8.4-SESSION-01',
        detector: 'header_scan',
        token: 'session_secure',
        mode: 'absence',
        confidence: 'inferred',
      },
    ];
    const evidence = inventoryEvidence({
      report: {
        inventoryVersion: 'inventory-1.1.0',
        facts: [],
        signals: [
          {
            detector: 'header_scan',
            kind: 'header',
            path: 'server.js',
            line: 2,
            token: 'session_secure',
          },
        ],
        detectorStatuses: { header_scan: 'completed' },
      },
      rules: absenceRules,
      detectorStatuses: { header_scan: 'completed' },
    });
    expect(evidence).toEqual([
      expect.objectContaining({
        controlCode: 'DPDPA-8.4-SESSION-01',
        kind: 'positive',
        scanner: 'header_scan',
      }),
    ]);
  });

  it('does not double count a control that declares both absence and positive rules', () => {
    const notices: InventoryRule[] = [
      {
        controlCode: 'DPDPA-5-NOTICE-01',
        detector: 'artefact_scan',
        token: 'privacy_notice',
        mode: 'absence',
        confidence: 'direct',
      },
      {
        controlCode: 'DPDPA-5-NOTICE-01',
        detector: 'artefact_scan',
        token: 'privacy_notice',
        mode: 'positive',
        confidence: 'direct',
      },
    ];
    const evidence = inventoryEvidence({
      report: {
        inventoryVersion: 'inventory-1.1.0',
        facts: [],
        signals: [
          {
            detector: 'artefact_scan',
            kind: 'artefact',
            path: 'privacy-notice.md',
            line: null,
            token: 'privacy_notice',
          },
        ],
        detectorStatuses: { artefact_scan: 'completed' },
      },
      rules: notices,
      detectorStatuses: { artefact_scan: 'completed' },
    });
    expect(evidence).toHaveLength(1);
    expect(evidence[0]).toMatchObject({
      controlCode: 'DPDPA-5-NOTICE-01',
      kind: 'positive',
    });
  });

  it('emits a violation finding when a violation-mode token is present', () => {
    const violationRules: InventoryRule[] = [
      {
        controlCode: 'DPDPA-8.4-DEP-01',
        detector: 'dep_scan',
        token: 'vulnerable_dependency',
        mode: 'violation',
        confidence: 'inferred',
      },
    ];
    const evidence = inventoryEvidence({
      report: {
        inventoryVersion: 'inventory-1.1.0',
        facts: [],
        signals: [
          {
            detector: 'dep_scan',
            kind: 'dependency',
            path: 'package.json',
            line: null,
            token: 'vulnerable_dependency',
          },
        ],
        detectorStatuses: { dep_scan: 'completed' },
      },
      rules: violationRules,
      detectorStatuses: { dep_scan: 'completed' },
    });
    expect(evidence).toEqual([
      expect.objectContaining({
        controlCode: 'DPDPA-8.4-DEP-01',
        kind: 'violation',
        scanner: 'dep_scan',
        filePath: 'package.json',
      }),
    ]);
  });

  it('emits no evidence for a violation-mode token that is absent', () => {
    const violationRules: InventoryRule[] = [
      {
        controlCode: 'DPDPA-8.4-DEP-01',
        detector: 'dep_scan',
        token: 'vulnerable_dependency',
        mode: 'violation',
        confidence: 'inferred',
      },
    ];
    const evidence = inventoryEvidence({
      report: {
        inventoryVersion: 'inventory-1.1.0',
        facts: [],
        signals: [],
        detectorStatuses: { dep_scan: 'completed' },
      },
      rules: violationRules,
      detectorStatuses: { dep_scan: 'completed' },
    });
    expect(evidence).toEqual([]);
  });

  it('lets dependency needs activate header and region absence rules', () => {
    const regionRules: InventoryRule[] = [
      {
        controlCode: 'DPDPA-8.4-SESSION-01',
        detector: 'header_scan',
        token: 'session_secure',
        mode: 'absence',
        confidence: 'inferred',
      },
      {
        controlCode: 'DPDPA-16-REGION-01',
        detector: 'region_scan',
        token: 'ap-south-1',
        mode: 'absence',
        confidence: 'inferred',
      },
    ];
    const evidence = inventoryEvidence({
      report: {
        inventoryVersion: 'inventory-1.1.0',
        facts: [],
        signals: [
          {
            detector: 'dep_scan',
            kind: 'dependency',
            path: 'package.json',
            line: null,
            token: 'dependency.web',
          },
          {
            detector: 'dep_scan',
            kind: 'dependency',
            path: 'package.json',
            line: null,
            token: 'dependency.datastore',
          },
        ],
        detectorStatuses: {
          dep_scan: 'completed',
          header_scan: 'completed',
          region_scan: 'completed',
        },
      },
      rules: regionRules,
      detectorStatuses: {
        dep_scan: 'completed',
        header_scan: 'completed',
        region_scan: 'completed',
      },
    });
    expect(evidence.map((item) => item.controlCode).sort()).toEqual([
      'DPDPA-16-REGION-01',
      'DPDPA-8.4-SESSION-01',
    ]);
  });
});
