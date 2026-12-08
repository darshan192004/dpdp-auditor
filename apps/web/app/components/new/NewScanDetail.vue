<script setup lang="ts">
import { navigateTo } from '#app';
import { computed, ref } from 'vue';

import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import { useToasts } from '~/composables/useToasts';
import ScoreRing from '~/components/dashboard/ScoreRing.vue';
import SeverityBar from '~/components/dashboard/SeverityBar.vue';
import StatusChip from '~/components/dashboard/StatusChip.vue';
import DsSkeleton from '~/components/ds/DsSkeleton.vue';
import CommandPalette from '~/components/motion/CommandPalette.vue';
import HoverCard from '~/components/motion/HoverCard.vue';
import MetricTile from '~/components/motion/MetricTile.vue';
import MotionTextReveal from '~/components/motion/MotionTextReveal.vue';
import ScrollReveal from '~/components/motion/ScrollReveal.vue';
import CoverageBanner from '~/components/scan/CoverageBanner.vue';
import ScanProgress from '~/components/scan/ScanProgress.vue';
import ScoreCard from '~/components/scan/ScoreCard.vue';
import SectionBreakdown from '~/components/scan/SectionBreakdown.vue';
import {
  coverageFor,
  formatTimestamp,
  isTerminalStatus,
  scannerProgress,
  scanSections,
  type ScanDetail as ScanDetailView,
} from '~~/shared/scan';

const props = withDefaults(
  defineProps<{ scan: ScanDetailView | null; loading?: boolean; cancelling?: boolean }>(),
  {
    loading: false,
  },
);
const emit = defineEmits<{ cancel: [reason: string] }>();
const { push } = useToasts();

const CANCEL_REASON = 'Cancelled from the console';

const confirming = ref(false);
const openingReport = ref(false);
const coverage = computed(() => coverageFor(props.scan?.coverage ?? {}));
const running = computed(() => props.scan !== null && !isTerminalStatus(props.scan.status));
const sections = computed(() =>
  props.scan === null ? [] : scanSections(props.scan.sectionScores),
);
const scannerRows = computed(() =>
  props.scan === null ? [] : scannerProgress(props.scan.coverage),
);
const headerSubtitle = computed(() => {
  if (props.scan === null) return 'Scan detail and evidence trail.';
  const scan = props.scan;
  const parts = [`Branch: ${scan.ref}`];
  if (scan.commitSha) parts.push(`Commit: ${scan.commitSha.slice(0, 7)}`);
  const audited =
    scan.timestamps.completedAt ?? scan.timestamps.startedAt ?? scan.timestamps.queuedAt;
  parts.push(`Audited: ${formatTimestamp(audited)}`);
  if (scan.rulePackVersion) parts.push(`Rule pack: ${scan.rulePackVersion}`);
  return parts.join(' · ');
});
const paletteOpen = ref(false);
const legacy = computed(() => props.scan?.scoringVersion === '1.0.0');
const assessment = computed(() => props.scan?.assessment ?? null);
const attestedCount = computed(() => {
  const counts = assessment.value?.verdictCounts;
  if (counts === undefined || counts === null) return 0;
  return (counts.ATTESTED_PASS ?? 0) + (counts.ATTESTED_FAIL ?? 0);
});
const unavailableDetectors = computed(() =>
  Object.entries(assessment.value?.detectorStatuses ?? {})
    .filter(([, status]) => status !== 'completed')
    .map(([detector]) => detector),
);
const gradeReason = computed(() => assessment.value?.gradeWithheldReason ?? null);
const gradeWithheld = computed(
  () => gradeReason.value === 'partial_coverage' || gradeReason.value === 'insufficient_evidence',
);
const gradeBanner = computed(() => {
  if (gradeReason.value === 'insufficient_evidence') return 'Insufficient evidence — no letter';
  if (gradeReason.value === 'partial_coverage') {
    return 'Partial coverage — no letter. Score provisional.';
  }
  return null;
});
const evidenceCoverage = computed(() => {
  const value = assessment.value?.evidenceCoverage;
  return value === null || value === undefined ? '—' : `${Math.round(value * 100)}%`;
});
const openGaps = computed(() => assessment.value?.openGaps ?? 0);
// verdictCounts is authoritative for the tile count; the code list only
// drives the chips and may be empty when detectors recorded no control codes.
const unknownCount = computed(
  () => assessment.value?.verdictCounts.UNKNOWN ?? assessment.value?.unknownControls.length ?? 0,
);
const unknownCodes = computed(() => assessment.value?.unknownControls ?? []);
const unknownChips = computed(() =>
  unknownCodes.value.length > 0 ? unknownCodes.value : ['No control codes recorded'],
);
const consentCaption = computed(() => {
  const base = `${unknownCount.value} controls could not be determined`;
  return unknownCount.value > 0 && unknownCodes.value.length === 0
    ? `${base}; control codes not recorded in this scan`
    : base;
});
const consentGating = computed(() => {
  const ratio = assessment.value?.consentGatingRatio;
  return ratio === null || ratio === undefined
    ? 'Could not determine'
    : `${Math.round(ratio * 100)}%`;
});
const detectorNote = computed(() => {
  const statuses = assessment.value?.detectorStatuses;
  if (!statuses || Object.keys(statuses).length === 0) return null;
  const detail = Object.entries(statuses)
    .map(([detector, status]) => `${detector} ${status}`)
    .join(', ');
  return `Detector status: ${detail}.`;
});
const coverageBannerNote = computed(
  () =>
    coverage.value.note ?? (detectorNote.value ? 'Detector status recorded for this scan.' : null),
);
const actionClass =
  'inline-flex items-center rounded-[var(--radius-control)] border border-outline-strong bg-surface text-on-surface px-3 py-1.5 text-body-sm transition-colors duration-[var(--motion-fast)] hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:outline-none';
const primaryActionClass =
  'inline-flex items-center gap-2 rounded-[var(--radius-control)] bg-primary text-on-primary px-4 py-2 text-label-lg transition-colors duration-[var(--motion-fast)] hover:bg-primary-slate focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60';
const secondaryLinks = computed(() => {
  if (props.scan === null) return [];
  return [
    { label: 'Coverage', href: `/app/scans/${props.scan.id}/coverage` },
    { label: 'Remediation', href: `/app/scans/${props.scan.id}/remediation` },
    {
      label: 'Attestations',
      href: `/app/readiness/attestations?repoId=${props.scan.repository.id}`,
    },
    { label: 'Data Inventory', href: `/app/readiness/inventory?scanId=${props.scan.id}` },
    { label: 'Gaps found', href: `/app/readiness/gaps?scanId=${props.scan.id}` },
    { label: 'Fix Plan', href: `/app/readiness/fix-plan?scanId=${props.scan.id}` },
    { label: 'Exports', href: `/app/readiness/exports?scanId=${props.scan.id}` },
  ];
});

async function onPaletteNavigate(item: { href: string }): Promise<void> {
  await navigateTo(item.href);
}

function confirmCancel(): void {
  emit('cancel', CANCEL_REASON);
  confirming.value = false;
}

/** Report previews are read-only; reserve explicitly via POST (docs/api.md §6.1). */
async function openReport(): Promise<void> {
  if (openingReport.value || props.scan === null) return;
  openingReport.value = true;
  try {
    const response = await $fetch<{ data: { id: string } }>('/api/v1/report/pdf', {
      method: 'POST',
      body: { scanId: props.scan.id },
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
    await navigateTo(`/report/${response.data.id}`);
  } catch {
    push('error', 'Report unavailable', 'The report could not be opened. Please try again.');
  } finally {
    openingReport.value = false;
  }
}
</script>

<template>
  <div class="surface-enter min-w-0">
    <DsSkeleton v-if="loading || scan === null" class="mt-6 h-64" />
    <template v-else>
      <DashboardPageHeader :title="scan.repository.fullName" :subtitle="headerSubtitle">
        <template #actions>
          <StatusChip :status="scan.status" />
          <NuxtLink to="/app/scans?new=1" :class="actionClass">Rescan</NuxtLink>
          <NuxtLink :to="`/app/scans/${scan.id}/findings`" :class="actionClass">
            Findings ({{ scan.counts.total }})
          </NuxtLink>
          <button
            type="button"
            :class="primaryActionClass"
            :disabled="openingReport"
            @click="openReport"
          >
            <span class="material-symbols-outlined" :style="{ fontSize: '18px' }" aria-hidden="true"
              >picture_as_pdf</span
            >
            {{ openingReport ? 'Opening…' : 'Download PDF' }}
          </button>
          <button
            type="button"
            :class="actionClass"
            data-action="open-command-palette"
            aria-haspopup="dialog"
            @click="paletteOpen = true"
          >
            Quick actions
          </button>
          <button
            v-if="running && !confirming"
            type="button"
            :disabled="cancelling"
            data-action="request-cancel"
            class="border-risk-critical-border text-risk-critical-text hover:bg-risk-critical-bg focus-visible:ring-risk-critical-border inline-flex items-center rounded-[var(--radius-control)] border px-3 py-1.5 text-sm transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:outline-none"
            @click="confirming = true"
          >
            Cancel scan
          </button>
        </template>
      </DashboardPageHeader>

      <nav
        v-if="secondaryLinks.length > 0"
        aria-label="Related scan views"
        class="border-outline mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b pb-3"
      >
        <NuxtLink
          v-for="link in secondaryLinks"
          :key="link.label"
          :to="link.href"
          class="text-text-secondary hover:text-on-surface focus-visible:ring-secondary text-label-md rounded-[var(--radius-control)] transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          {{ link.label }}
        </NuxtLink>
      </nav>

      <div
        v-if="gradeWithheld"
        role="status"
        data-testid="readiness-banner"
        class="border-risk-high-border bg-risk-high-bg text-risk-high-text mb-4 flex items-start gap-2 rounded-[var(--radius-card)] border px-4 py-3 text-sm"
      >
        {{ gradeBanner }}
      </div>

      <div
        v-show="running && confirming"
        role="alertdialog"
        aria-label="Confirm cancellation"
        class="border-risk-critical-border bg-surface mb-4 rounded-[var(--radius-card)] border p-4 shadow-[var(--shadow-card)]"
      >
        <p class="text-on-surface text-body-sm">Cancel this scan? Partial results are kept.</p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            data-action="cancel"
            class="bg-risk-critical-solid text-ink-50 hover:bg-risk-critical-text focus-visible:ring-risk-critical-border inline-flex items-center rounded-[var(--radius-control)] px-3 py-1.5 text-sm font-medium transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            @click="confirmCancel"
          >
            Confirm cancel
          </button>
          <button type="button" :class="actionClass" @click="confirming = false">
            Keep running
          </button>
        </div>
      </div>

      <div class="surface-enter surface-enter-delay-1 mt-4 grid gap-6 lg:grid-cols-12">
        <section
          class="bg-surface border-outline card-elevate grid gap-5 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] lg:col-span-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:p-6"
        >
          <div
            class="border-outline flex flex-col justify-center border-b pb-5 lg:border-r lg:border-b-0 lg:pr-5 lg:pb-0"
          >
            <ScoreRing
              :score="scan.score"
              :grade="scan.grade"
              :coverage="coverage"
              :reason="gradeReason"
            />
            <div v-if="gradeWithheld" data-testid="grade-tile" class="mt-3 pl-1">
              <p class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">Grade</p>
              <p class="text-on-surface font-title text-title-lg">No letter</p>
            </div>
          </div>
          <div class="min-w-0">
            <CoverageBanner
              v-if="!legacy && coverageBannerNote"
              :note="coverageBannerNote ?? ''"
              :evidence-note="detectorNote"
            />
            <ScoreCard
              v-else
              :scan-id="scan.id"
              :score="scan.score"
              :grade="coverage.state === 'partial' ? null : scan.grade"
              :previous-score="scan.previousScore"
              :coverage="coverage.state"
              :coverage-note="coverage.note"
              :counts="scan.counts"
              :legacy="legacy"
            />
            <SeverityBar :counts="scan.counts" class="mt-5" />
          </div>
        </section>

        <section
          aria-labelledby="scanner-coverage-heading"
          class="bg-surface border-outline surface-enter surface-enter-delay-2 flex flex-col rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] lg:col-span-5"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="scanner-coverage-heading" class="text-on-surface font-title text-title-lg">
              Scanner Coverage
            </h2>
            <span class="text-text-muted text-mono-sm font-mono">
              {{ scan.counts.total }} findings · {{ coverage.state }} coverage
            </span>
          </div>
          <div class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div
              v-for="row in scannerRows"
              :key="row.scanner"
              class="bg-canvas border-outline flex flex-col gap-1 rounded-[var(--radius-card)] border p-4"
            >
              <div class="flex items-center justify-between">
                <span class="text-on-surface font-title text-title-md">{{ row.label }}</span>
                <span
                  class="h-2 w-2 rounded-full"
                  :class="row.status === 'completed' ? 'bg-success' : 'bg-medium'"
                  aria-hidden="true"
                />
              </div>
              <span
                class="text-mono-sm font-mono"
                :class="row.status === 'completed' ? 'text-success-text' : 'text-medium-text'"
              >
                {{ row.statusLabel }}
              </span>
              <span class="text-text-secondary text-mono-sm font-mono">
                {{ row.status === 'completed' ? 'Evidence recorded' : 'Outcome not determined' }}
              </span>
            </div>
          </div>
          <p class="text-text-muted text-body-sm mt-3">
            Readiness reflects technical evidence from static code and IaC analysis. It is not legal
            advice or formal certification.
          </p>
        </section>
      </div>

      <div
        class="surface-enter surface-enter-delay-2 mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricTile
          label="Score"
          :value="scan.score === null ? '—' : scan.score.toFixed(1)"
          caption="Readiness score"
        />
        <MetricTile
          label="Evidence coverage"
          :value="evidenceCoverage"
          :caption="
            legacy ? 'Legacy scoring: no evidence coverage' : 'Weight of determinable controls'
          "
          :tone="
            assessment && assessment.evidenceCoverage !== null && assessment.evidenceCoverage < 0.5
              ? 'warning'
              : 'neutral'
          "
          test-id="evidence-coverage-tile"
        />
        <MetricTile
          label="Open gaps"
          :value="String(openGaps)"
          caption="Cited evidence of a gap"
          :tone="openGaps > 0 ? 'gap' : 'neutral'"
          test-id="open-gaps-tile"
        />
        <MetricTile
          label="Consent gating"
          :value="consentGating"
          :caption="consentCaption"
          test-id="consent-gating-tile"
        />
        <MetricTile
          v-if="attestedCount > 0"
          label="Attested statements"
          :value="String(attestedCount)"
          caption="Human statements; not code evidence"
          test-id="attested-statements-tile"
        />
        <MetricTile
          v-if="unavailableDetectors.length > 0"
          label="Detectors unavailable"
          :value="String(unavailableDetectors.length)"
          :caption="`${unavailableDetectors.join(', ')} — outcome not determined`"
          tone="warning"
          test-id="detectors-unavailable-tile"
        />
      </div>

      <ScrollReveal>
        <section
          class="bg-surface border-status-partial-border mt-6 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)]"
          aria-labelledby="unknown-heading"
        >
          <MotionTextReveal
            id="unknown-heading"
            as="h2"
            text="Could not determine"
            class="text-on-surface font-title text-title-lg"
          />
          <p class="text-text-secondary text-body-sm mt-2 max-w-3xl">
            These controls need evidence the code scan could not determine. Add a detector, provide
            documentation, or verify manually. Unknown controls never become evidence of a
            safeguard.
          </p>
          <div class="mt-3 flex flex-wrap gap-2">
            <HoverCard
              v-for="code in unknownChips"
              :key="code"
              label="Could not determine"
              detail="This control has no determinable code evidence in this scan."
            >
              <span
                class="border-outline bg-surface-secondary text-text-secondary text-mono-sm rounded-[var(--radius-pill)] border px-2 py-0.5 font-mono"
                >{{ code }}</span
              >
            </HoverCard>
          </div>
        </section>
      </ScrollReveal>

      <CommandPalette
        :open="paletteOpen"
        :items="[
          { id: 'findings', label: 'Findings', href: `/app/scans/${scan.id}/findings` },
          { id: 'coverage', label: 'Coverage', href: `/app/scans/${scan.id}/coverage` },
          { id: 'remediation', label: 'Remediation', href: `/app/scans/${scan.id}/remediation` },
          {
            id: 'attestations',
            label: 'Attestations',
            href: `/app/readiness/attestations?repoId=${scan.repository.id}`,
          },
          {
            id: 'inventory',
            label: 'Data Inventory',
            href: `/app/readiness/inventory?scanId=${scan.id}`,
          },
          {
            id: 'gaps',
            label: 'Gaps found',
            href: `/app/readiness/gaps?scanId=${scan.id}`,
          },
          {
            id: 'fix-plan',
            label: 'Fix Plan',
            href: `/app/readiness/fix-plan?scanId=${scan.id}`,
          },
          {
            id: 'exports',
            label: 'Exports',
            href: `/app/readiness/exports?scanId=${scan.id}`,
          },
          { id: 'rules', label: 'Rules', href: '/app/rules' },
        ]"
        @navigate="onPaletteNavigate"
        @close="paletteOpen = false"
      />

      <ScanProgress
        v-if="running"
        :scan-id="scan.id"
        :status="scan.status"
        :coverage="scan.coverage"
        :timestamps="scan.timestamps"
        :can-cancel="false"
      />

      <SectionBreakdown :scan-id="scan.id" :rows="sections" class="mt-6" />
    </template>
  </div>
</template>
