import { z } from 'zod';
import { FINDING_SEVERITIES } from './finding';
import { detectorStatusSchema } from './readiness';
import { isoTimestampSchema } from './timestamps';

/**
 * Runtime contract for the report read model served by
 * `GET /api/v1/report/pdf/:reportId/view` (docs/api.md 10.6).
 *
 * The orchestrator serves two shapes behind the same route: the legacy
 * finding-based model and the readiness-v2 section model. The web BFF validates
 * whichever arrives against these strict objects before rendering, so an
 * unexpected field or missing required field fails closed instead of reaching
 * the page. Keep this file aligned with `buildReportViewModel` and
 * `buildReportV2ViewModel` in the orchestrator.
 */

/** The nine ordered, readiness-only sections of the v2 report. */
export const REPORT_V2_SECTION_IDS = [
  'executive_summary',
  'gaps_by_section',
  'evidence_of_safeguards',
  'could_not_determine',
  'data_inventory_summary',
  'fix_plan',
  'methodology',
  'limitations',
  'disclaimer',
] as const;
export type ReportV2SectionId = (typeof REPORT_V2_SECTION_IDS)[number];

export const SCAN_STATUSES = [
  'queued',
  'cloning',
  'scanning',
  'mapping',
  'completed',
  'failed',
  'cancelled',
  'expired',
] as const;

export const SCANNER_STATUSES = [
  'pending',
  'running',
  'completed',
  'failed',
  'timed_out',
  'skipped',
] as const;

export const SCAN_GRADES = ['A', 'B', 'C', 'D', 'F'] as const;

const SCANNER_NAMES = ['semgrep', 'checkov', 'gitleaks'] as const;

const MAPPING_CONFIDENCES = ['direct', 'inferred', 'advisory'] as const;

const FINDING_STATUSES = ['open', 'false_positive', 'accepted_risk', 'fixed', 'reopened'] as const;

const COMMIT_SHA_PATTERN = /^[0-9a-f]{40}$/;

const brandingSchema = z
  .object({
    logoUrl: z.string().nullable(),
    primaryColor: z.string().nullable(),
    footerText: z.string().nullable(),
  })
  .strict();

const reportHeaderSchema = z
  .object({
    report: z
      .object({
        id: z.string().min(1),
        format: z.string().min(1),
        templateVersion: z.string().min(1),
        createdAt: isoTimestampSchema,
      })
      .strict(),
    organization: z
      .object({
        id: z.string().min(1),
        name: z.string().min(1),
        slug: z.string().min(1),
        dataRegion: z.string().min(1),
        branding: brandingSchema,
      })
      .strict(),
    scan: z
      .object({
        id: z.string().min(1),
        repository: z
          .object({
            id: z.string().min(1),
            fullName: z.string().min(1),
            visibility: z.string().min(1),
          })
          .strict(),
        ref: z.string().min(1),
        commitSha: z.string().regex(COMMIT_SHA_PATTERN).nullable(),
        status: z.enum(SCAN_STATUSES),
        score: z.number().nullable(),
        grade: z.enum(SCAN_GRADES).nullable(),
        sectionScores: z.record(z.string(), z.number().nullable()),
        counts: z
          .object({
            critical: z.number().int().nonnegative(),
            high: z.number().int().nonnegative(),
            medium: z.number().int().nonnegative(),
            low: z.number().int().nonnegative(),
            info: z.number().int().nonnegative(),
            total: z.number().int().nonnegative(),
          })
          .strict(),
        coverage: z.record(z.string(), z.enum(SCANNER_STATUSES)),
        coverageStatus: z.enum(['full', 'partial']).nullable(),
        evidenceCoverage: z.number().min(0).max(1).nullable(),
        scannerVersions: z.record(z.string(), z.string()),
        rulePackVersion: z.string().nullable(),
        scoringVersion: z.string().nullable(),
        timestamps: z
          .object({
            queuedAt: isoTimestampSchema,
            startedAt: isoTimestampSchema.nullable(),
            completedAt: isoTimestampSchema.nullable(),
            durationMs: z.number().int().nonnegative().nullable(),
          })
          .strict(),
      })
      .strict(),
    generatedAt: isoTimestampSchema,
  })
  .strict();

const reportFindingSchema = z
  .object({
    id: z.string().min(1),
    scanId: z.string().min(1),
    scanner: z.enum(SCANNER_NAMES),
    scannerRuleId: z.string().min(1),
    severity: z.enum(FINDING_SEVERITIES),
    confidence: z.enum(MAPPING_CONFIDENCES),
    status: z.enum(FINDING_STATUSES),
    isNew: z.boolean(),
    filePath: z.string().nullable(),
    lineStart: z.number().int().nullable(),
    lineEnd: z.number().int().nullable(),
    message: z.string(),
    evidence: z
      .object({
        redacted: z.string().optional(),
        hash: z.string().nullable(),
      })
      .strict(),
    dpdpa: z
      .object({
        code: z.string().min(1),
        section: z.string(),
        title: z.string(),
        severity: z.enum(FINDING_SEVERITIES),
        rationale: z.string().nullable(),
      })
      .strict()
      .nullable(),
    remediation: z
      .object({
        summary: z.string(),
        steps: z.array(z.string()),
      })
      .strict()
      .nullable(),
  })
  .strict();

const coverageBannerSchema = z
  .object({
    detector: z.string().min(1),
    status: detectorStatusSchema,
    reasonCode: z.literal('detector_unavailable'),
    controlCodes: z.array(z.string()),
    message: z.string(),
  })
  .strict();

const sectionRowSchema = z
  .object({
    controlCode: z.string().optional(),
    section: z.string().optional(),
    verdict: z.string().optional(),
    reasonCode: z.string().optional(),
    remedy: z.string().optional(),
  })
  .strict();

const tableRowSchema = z
  .object({
    provision: z.string(),
    effectiveFrom: z.string(),
    sourceUrl: z.string(),
    verifiedOn: z.string(),
  })
  .strict();

const reportSectionSchema = z
  .object({
    id: z.enum(REPORT_V2_SECTION_IDS),
    title: z.string().min(1),
    rows: z.array(sectionRowSchema).optional(),
    groups: z
      .array(
        z
          .object({
            section: z.string(),
            rows: z.array(sectionRowSchema),
          })
          .strict(),
      )
      .optional(),
    table: z.array(tableRowSchema).optional(),
    text: z.string().optional(),
  })
  .strict();

/** Pre-v2 reports: a flat list of top findings plus methodology and banners. */
export const legacyReportReadModelSchema = z
  .object({
    ...reportHeaderSchema.shape,
    topFindings: z.array(reportFindingSchema),
    methodology: z
      .object({
        scoringVersion: z.string().nullable(),
        rulePackVersion: z.string().nullable(),
        summary: z.string(),
      })
      .strict(),
    coverageBanners: z.array(coverageBannerSchema),
    disclaimer: z.string(),
  })
  .strict();

/** Readiness-v2 reports: ordered sections instead of a flat findings list. */
export const sectionReportReadModelSchema = z
  .object({
    ...reportHeaderSchema.shape,
    scoringVersion: z.string().min(1).nullable(),
    sections: z.array(reportSectionSchema),
  })
  .strict();

export const reportReadModelSchema = z.union([
  legacyReportReadModelSchema,
  sectionReportReadModelSchema,
]);

export type LegacyReportReadModel = z.infer<typeof legacyReportReadModelSchema>;
export type SectionReportReadModel = z.infer<typeof sectionReportReadModelSchema>;
export type ReportReadModel = z.infer<typeof reportReadModelSchema>;
