import { describe, expect, it } from 'vitest';
import {
  REPORT_V2_SECTION_IDS,
  legacyReportReadModelSchema,
  reportReadModelSchema,
  sectionReportReadModelSchema,
} from '../src/report-read-model';

function header() {
  return {
    report: {
      id: 'rpt_1',
      format: 'standard',
      templateVersion: '2.0.0',
      createdAt: '2026-11-04T10:05:00.000Z',
    },
    organization: {
      id: '0f000000-0000-4000-8000-000000000001',
      name: 'Acme',
      slug: 'acme',
      dataRegion: 'in',
      branding: { logoUrl: null, primaryColor: null, footerText: null },
    },
    scan: {
      id: '0f000000-0000-4000-8000-000000000010',
      repository: {
        id: '0f000000-0000-4000-8000-000000000020',
        fullName: 'acme/payments-service',
        visibility: 'private',
      },
      ref: 'main',
      commitSha: '9f2c1d7e4b8a6c0f3e2d1b0a9c8d7e6f5a4b3c2d',
      status: 'completed',
      score: 82.6,
      grade: 'B',
      sectionScores: { '5': 85, '8(4)': 68.2, '12': null },
      counts: { critical: 0, high: 1, medium: 2, low: 3, info: 4, total: 10 },
      coverage: { semgrep: 'completed', checkov: 'completed', gitleaks: 'completed' },
      coverageStatus: 'full',
      evidenceCoverage: 0.5,
      scannerVersions: { semgrep: '1.95.0', checkov: '3.2.0', gitleaks: '8.21.0' },
      rulePackVersion: '2026.10.1',
      scoringVersion: 'scoring-2.0.0',
      timestamps: {
        queuedAt: '2026-11-04T09:31:22.481Z',
        startedAt: '2026-11-04T09:31:49.112Z',
        completedAt: '2026-11-04T09:37:04.903Z',
        durationMs: 322_422,
      },
    },
    generatedAt: '2026-11-04T10:05:06.342Z',
  };
}

function legacyModel() {
  return {
    ...header(),
    topFindings: [],
    methodology: {
      scoringVersion: '1.0.0',
      rulePackVersion: '2026.10.1',
      summary: 'Weighted mean of assessed sections.',
    },
    coverageBanners: [
      {
        detector: 'semgrep',
        status: 'failed',
        reasonCode: 'detector_unavailable',
        controlCodes: ['DPDPA-8.4-ENC-01'],
        message: 'Could not determine from code: semgrep failed.',
      },
    ],
    disclaimer: 'A technical aid, not legal advice.',
  };
}

function sectionModel() {
  return {
    ...header(),
    scoringVersion: 'scoring-2.0.0',
    sections: REPORT_V2_SECTION_IDS.map((id) => ({
      id,
      title: id,
      text: 'Readiness evidence only.',
    })),
  };
}

describe('report read model contract', () => {
  it('exposes the nine ordered readiness sections', () => {
    expect(REPORT_V2_SECTION_IDS).toEqual([
      'executive_summary',
      'gaps_by_section',
      'evidence_of_safeguards',
      'could_not_determine',
      'data_inventory_summary',
      'fix_plan',
      'methodology',
      'limitations',
      'disclaimer',
    ]);
  });

  it('parses the legacy finding-based shape', () => {
    expect(legacyReportReadModelSchema.parse(legacyModel())).toBeTruthy();
  });

  it('parses the readiness-v2 section shape', () => {
    expect(sectionReportReadModelSchema.parse(sectionModel())).toBeTruthy();
  });

  it('selects the shape through the union', () => {
    expect(reportReadModelSchema.parse(legacyModel())).toBeTruthy();
    expect(reportReadModelSchema.parse(sectionModel())).toBeTruthy();
  });

  it('rejects unknown fields instead of passing them through', () => {
    const withExtra = { ...sectionModel(), unexpected: 'leak' };
    expect(reportReadModelSchema.safeParse(withExtra).success).toBe(false);

    const nestedExtra = sectionModel();
    nestedExtra.scan = { ...nestedExtra.scan, unexpected: 'leak' } as typeof nestedExtra.scan;
    expect(reportReadModelSchema.safeParse(nestedExtra).success).toBe(false);
  });

  it('rejects a missing required field', () => {
    const { disclaimer: _disclaimer, ...withoutDisclaimer } = legacyModel();
    expect(reportReadModelSchema.safeParse(withoutDisclaimer).success).toBe(false);
  });

  it('rejects a payload that mixes both shapes', () => {
    const hybrid = { ...sectionModel(), topFindings: [] };
    expect(reportReadModelSchema.safeParse(hybrid).success).toBe(false);
  });

  it('rejects an unknown section id', () => {
    const model = sectionModel();
    model.sections = [{ ...model.sections[0], id: 'freeform' }] as unknown as typeof model.sections;
    expect(reportReadModelSchema.safeParse(model).success).toBe(false);
  });

  it('rejects an unknown scanner coverage status', () => {
    const model = sectionModel();
    model.scan = { ...model.scan, coverage: { semgrep: 'maybe' } } as typeof model.scan;
    expect(reportReadModelSchema.safeParse(model).success).toBe(false);
  });
});
