<script setup lang="ts">
/**
 * P5-22: accessible HTML report preview (docs/api.md 10.6). Same view model
 * the PDF renderer consumes, so the numbers on screen equal the numbers in
 * the PDF. Print layout gives it A4 geometry with no app chrome.
 *
 * Two payload shapes are served by the same route: the legacy finding-based
 * model and the readiness-v2 section model. The page renders whichever the
 * orchestrator returns so enabling the v2 flag cannot blank the preview.
 */
import { computed } from 'vue';

import { formatTimestamp } from '~~/shared/scan';
import DsSkeleton from '~/components/ds/DsSkeleton.vue';
import DownloadButton from '~/components/report/DownloadButton.vue';
import {
  formatFindingControl,
  formatSectionScore,
  type ReportFindingControl,
} from '~/utils/report-format';

definePageMeta({ layout: 'print' });

interface ReportHeader {
  report: { id: string; format: string; templateVersion: string; createdAt: string };
  organization: { name: string; slug: string; dataRegion: string };
  scan: {
    id: string;
    repository: { fullName: string; visibility: string };
    ref: string;
    commitSha: string | null;
    status: string;
    score: number | null;
    grade: string | null;
    sectionScores: Record<string, number | null>;
    counts: {
      critical: number;
      high: number;
      medium: number;
      low: number;
      info: number;
      total: number;
    };
    coverage: Record<string, string>;
    rulePackVersion: string | null;
    scoringVersion: string | null;
    timestamps: {
      queuedAt: string;
      startedAt: string | null;
      completedAt: string | null;
      durationMs: number | null;
    };
  };
  generatedAt: string;
}

interface LegacyReport extends ReportHeader {
  topFindings: Array<{
    id: string;
    message: string;
    severity: string;
    scanner: string;
    dpdpa: ReportFindingControl | null;
    status: string;
  }>;
  methodology: { scoringVersion: string | null; rulePackVersion: string | null; summary: string };
  disclaimer: string;
}

interface SectionRow {
  controlCode?: string;
  section?: string;
  verdict?: string;
  reasonCode?: string;
  remedy?: string;
}

interface ReportSection {
  id: string;
  title: string;
  rows?: SectionRow[];
  groups?: Array<{ section: string; rows: SectionRow[] }>;
  table?: Array<{
    provision: string;
    effectiveFrom: string;
    sourceUrl: string;
    verifiedOn: string;
  }>;
  text?: string;
}

interface SectionReport extends ReportHeader {
  scoringVersion: string;
  sections: ReportSection[];
}

type ReportViewModel = LegacyReport | SectionReport;

const route = useRoute();
const reportId = computed(() => String(route.params.reportId));

const { data, status } = await useFetch<{ data: ReportViewModel }>(
  () => `/api/v1/report/pdf/${reportId.value}/view`,
);

const report = computed<ReportViewModel | null>(() => data.value?.data ?? null);
const loading = computed(() => status.value === 'pending');
const sectionReport = computed<SectionReport | null>(() =>
  report.value !== null && Array.isArray((report.value as SectionReport).sections)
    ? (report.value as SectionReport)
    : null,
);
const legacyReport = computed<LegacyReport | null>(() =>
  report.value !== null && Array.isArray((report.value as LegacyReport).topFindings)
    ? (report.value as LegacyReport)
    : null,
);

const severityClass = (s: string) => {
  switch (s) {
    case 'critical':
      return 'bg-risk-critical-bg text-risk-critical-text border border-risk-critical-border';
    case 'high':
      return 'bg-risk-high-bg text-risk-high-text border border-risk-high-border';
    case 'medium':
      return 'bg-risk-medium-bg text-risk-medium-text border border-risk-medium-border';
    case 'low':
      return 'bg-risk-low-bg text-risk-low-text border border-risk-low-border';
    default:
      return 'bg-neutral-bg text-neutral-text border border-outline';
  }
};

const verdictClass = (v: string | undefined) => {
  switch (v) {
    case 'FAIL':
      return 'bg-risk-high-bg text-risk-high-text border border-risk-high-border';
    case 'PARTIAL':
      return 'bg-risk-medium-bg text-risk-medium-text border border-risk-medium-border';
    case 'PASS':
      return 'bg-risk-low-bg text-risk-low-text border border-risk-low-border';
    default:
      return 'bg-neutral-bg text-neutral-text border border-outline';
  }
};

function hasColumn(rows: SectionRow[] | undefined, key: keyof SectionRow): boolean {
  return (rows ?? []).some((row) => row[key] !== undefined);
}
</script>

<template>
  <div class="report-page">
    <DsSkeleton v-if="loading" class="h-32" />
    <template v-else-if="report">
      <!-- P5-21: keep the PDF workflow beside the preview (review follow-up). -->
      <section
        class="report-export border-outline bg-surface surface-enter mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border px-5 py-4 shadow-[var(--shadow-card)] print:hidden"
        aria-label="PDF export"
      >
        <div>
          <p class="text-text-muted text-mono-sm font-mono uppercase">
            DPDPA Technical Evidence Report
          </p>
          <p class="text-on-surface text-body-sm mt-1 font-mono">Report {{ report.report.id }}</p>
        </div>
        <DownloadButton
          :scan-id="report.scan.id"
          :report-id="report.report.id"
          :can-export="report.scan.status === 'completed'"
        />
      </section>
      <article class="report-preview">
        <header class="border-outline mb-8 border-b pb-6">
          <p class="text-secondary text-mono-sm font-mono uppercase">
            DPDPA Technical Evidence Report
          </p>
          <h1 class="text-on-surface font-headline text-headline-lg mt-1">
            {{ report.scan.repository.fullName }} — DPDPA Readiness Report
          </h1>
          <dl
            class="text-text-secondary text-body-sm mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            <div>
              <dt class="text-text-muted text-label-md tracking-wider uppercase">Scan</dt>
              <dd>{{ report.scan.id }}</dd>
            </div>
            <div>
              <dt class="text-text-muted text-label-md tracking-wider uppercase">Branch</dt>
              <dd>{{ report.scan.ref }}</dd>
            </div>
            <div>
              <dt class="text-text-muted text-label-md tracking-wider uppercase">Commit</dt>
              <dd class="font-mono">{{ report.scan.commitSha?.slice(0, 8) ?? '—' }}</dd>
            </div>
            <div>
              <dt class="text-text-muted text-label-md tracking-wider uppercase">Score</dt>
              <dd>{{ report.scan.score ?? '—' }} (Grade {{ report.scan.grade ?? '—' }})</dd>
            </div>
            <div>
              <dt class="text-text-muted text-label-md tracking-wider uppercase">Generated</dt>
              <dd>{{ formatTimestamp(report.generatedAt) }}</dd>
            </div>
            <div>
              <dt class="text-text-muted text-label-md tracking-wider uppercase">Organization</dt>
              <dd>{{ report.organization.name }}</dd>
            </div>
          </dl>
        </header>

        <!-- Readiness-v2: ordered sections from the shared report view model. -->
        <template v-if="sectionReport">
          <section
            v-for="section in sectionReport.sections"
            :key="section.id"
            class="mb-8"
            :aria-labelledby="`${section.id}-heading`"
          >
            <h2 :id="`${section.id}-heading`" class="mb-4 text-xl font-semibold">
              {{ section.title }}
            </h2>

            <p v-if="section.text" class="text-text-secondary">{{ section.text }}</p>

            <dl
              v-if="section.id === 'executive_summary' && section.rows"
              class="text-text-secondary text-body-sm grid grid-cols-2 gap-2"
            >
              <template v-for="row in section.rows" :key="row.section">
                <dt class="text-text-muted text-label-md tracking-wider uppercase">
                  {{ row.section }}
                </dt>
                <dd>{{ row.remedy ?? '—' }}</dd>
              </template>
            </dl>

            <table
              v-else-if="section.rows && section.rows.length > 0"
              class="block w-full overflow-x-auto text-sm"
            >
              <thead>
                <tr class="text-text-secondary border-outline text-label-md border-b text-left">
                  <th v-if="hasColumn(section.rows, 'section')" class="pb-2">Section</th>
                  <th v-if="hasColumn(section.rows, 'controlCode')" class="pb-2">Control</th>
                  <th v-if="hasColumn(section.rows, 'verdict')" class="pb-2">Verdict</th>
                  <th v-if="hasColumn(section.rows, 'reasonCode')" class="pb-2">Reason</th>
                  <th v-if="hasColumn(section.rows, 'remedy')" class="pb-2">Remedy</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, index) in section.rows"
                  :key="`${section.id}-${index}`"
                  class="border-outline border-b"
                >
                  <td v-if="hasColumn(section.rows, 'section')" class="py-2">
                    {{ row.section ?? '—' }}
                  </td>
                  <td v-if="hasColumn(section.rows, 'controlCode')" class="py-2 font-mono text-xs">
                    {{ row.controlCode ?? '—' }}
                  </td>
                  <td v-if="hasColumn(section.rows, 'verdict')" class="py-2">
                    <span
                      v-if="row.verdict"
                      class="rounded px-2 py-0.5 text-xs font-medium"
                      :class="verdictClass(row.verdict)"
                      >{{ row.verdict }}</span
                    >
                    <span v-else>—</span>
                  </td>
                  <td v-if="hasColumn(section.rows, 'reasonCode')" class="py-2 font-mono text-xs">
                    {{ row.reasonCode ?? '—' }}
                  </td>
                  <td v-if="hasColumn(section.rows, 'remedy')" class="py-2">
                    {{ row.remedy ?? '—' }}
                  </td>
                </tr>
              </tbody>
            </table>

            <div v-for="group in section.groups ?? []" :key="`${section.id}-${group.section}`">
              <h3 class="mt-4 mb-2 text-base font-semibold">Section {{ group.section }}</h3>
              <table class="block w-full overflow-x-auto text-sm">
                <thead>
                  <tr class="text-text-secondary border-outline text-label-md border-b text-left">
                    <th class="pb-2">Control</th>
                    <th class="pb-2">Verdict</th>
                    <th class="pb-2">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="row in group.rows"
                    :key="row.controlCode ?? `${group.section}-${row.reasonCode}`"
                    class="border-outline border-b"
                  >
                    <td class="py-2 font-mono text-xs">{{ row.controlCode ?? '—' }}</td>
                    <td class="py-2">{{ row.verdict ?? '—' }}</td>
                    <td class="py-2 font-mono text-xs">{{ row.reasonCode ?? '—' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <table
              v-if="section.table && section.table.length > 0"
              class="mt-4 block w-full overflow-x-auto text-sm"
            >
              <thead>
                <tr class="text-text-secondary border-outline text-label-md border-b text-left">
                  <th class="pb-2">Provision</th>
                  <th class="pb-2">Effective from</th>
                  <th class="pb-2">Source</th>
                  <th class="pb-2">Verified</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="commencement in section.table"
                  :key="commencement.provision"
                  class="border-outline border-b"
                >
                  <td class="py-2">{{ commencement.provision }}</td>
                  <td class="py-2">{{ commencement.effectiveFrom }}</td>
                  <td class="py-2">
                    <a class="underline" :href="commencement.sourceUrl" rel="noreferrer">
                      source
                    </a>
                  </td>
                  <td class="py-2">{{ commencement.verifiedOn }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </template>

        <!-- Legacy finding-based model kept for pre-v2 scans. -->
        <template v-else-if="legacyReport">
          <section class="mb-8" aria-labelledby="score-heading">
            <h2 id="score-heading" class="mb-4 text-xl font-semibold">Readiness score</h2>
            <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div
                class="bg-surface-raised border-outline rounded-[var(--radius-control)] border p-4"
              >
                <p class="text-on-surface font-score text-score-lg">
                  {{ legacyReport.scan.score ?? '—' }}
                </p>
                <p class="text-text-muted text-body-sm">Overall score</p>
              </div>
              <div
                class="bg-surface-raised border-outline rounded-[var(--radius-control)] border p-4"
              >
                <p class="text-on-surface font-score text-score-lg">
                  {{ legacyReport.scan.grade ?? '—' }}
                </p>
                <p class="text-text-muted text-body-sm">Grade</p>
              </div>
              <div
                class="bg-surface-raised border-outline rounded-[var(--radius-control)] border p-4"
              >
                <p class="text-on-surface font-score text-score-lg">
                  {{ legacyReport.scan.counts.total }}
                </p>
                <p class="text-text-muted text-body-sm">Total findings</p>
              </div>
            </div>
          </section>

          <section class="mb-8" aria-labelledby="section-scores-heading">
            <h2 id="section-scores-heading" class="mb-4 text-xl font-semibold">Section scores</h2>
            <table class="block w-full overflow-x-auto text-sm">
              <thead>
                <tr class="text-text-secondary border-outline text-label-md border-b text-left">
                  <th class="pb-2">Section</th>
                  <th class="pb-2 text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="[section, score] in Object.entries(legacyReport.scan.sectionScores)"
                  :key="section"
                  class="border-outline border-b"
                >
                  <td class="py-2 font-medium">{{ section }}</td>
                  <td class="py-2 text-right">{{ formatSectionScore(score) }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section class="mb-8" aria-labelledby="findings-heading">
            <h2 id="findings-heading" class="mb-4 text-xl font-semibold">Top Findings</h2>
            <div v-if="legacyReport.topFindings.length === 0" class="text-text-muted">
              No findings.
            </div>
            <table v-else class="block w-full overflow-x-auto text-sm">
              <thead>
                <tr class="text-text-secondary border-outline text-label-md border-b text-left">
                  <th class="pb-2">Severity</th>
                  <th class="pb-2">Message</th>
                  <th class="pb-2">Scanner</th>
                  <th class="pb-2">DPDPA control</th>
                  <th class="pb-2">Status</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="f in legacyReport.topFindings"
                  :key="f.id"
                  class="border-outline border-b"
                >
                  <td class="py-2">
                    <span
                      class="rounded px-2 py-0.5 text-xs font-medium"
                      :class="severityClass(f.severity)"
                      >{{ f.severity }}</span
                    >
                  </td>
                  <td class="py-2">{{ f.message }}</td>
                  <td class="py-2 font-mono text-xs">{{ f.scanner }}</td>
                  <td class="py-2">{{ formatFindingControl(f.dpdpa) }}</td>
                  <td class="py-2">{{ f.status }}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section class="mb-8" aria-labelledby="methodology-heading">
            <h2 id="methodology-heading" class="mb-4 text-xl font-semibold">Methodology</h2>
            <p class="text-text-secondary">{{ legacyReport.methodology.summary }}</p>
            <dl
              class="text-text-secondary text-body-sm mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
            >
              <div>
                <dt class="text-text-muted text-label-md tracking-wider uppercase">Rule Pack</dt>
                <dd>{{ legacyReport.methodology.rulePackVersion ?? '—' }}</dd>
              </div>
              <div>
                <dt class="text-text-muted text-label-md tracking-wider uppercase">Scoring</dt>
                <dd>{{ legacyReport.methodology.scoringVersion ?? '—' }}</dd>
              </div>
            </dl>
          </section>

          <section class="mb-8" aria-labelledby="disclaimer-heading">
            <h2 id="disclaimer-heading" class="mb-4 text-xl font-semibold">Disclaimer</h2>
            <p class="text-text-secondary">{{ legacyReport.disclaimer }}</p>
          </section>
        </template>

        <footer class="border-outline text-text-muted border-t pt-4 text-xs">
          Report generated on {{ formatTimestamp(report.generatedAt) }} by DPDPA Auditor.
        </footer>
      </article>
    </template>
    <p v-else class="text-text-muted">Report not found.</p>
  </div>
</template>

<style scoped>
.report-preview {
  max-width: 210mm;
  margin: 0 auto;
  padding: 24mm;
  font-family: var(--font-sans);
}
</style>
