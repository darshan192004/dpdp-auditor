<script setup lang="ts">
import { computed } from 'vue';

import { coverageFor, type ScanCounts, type ScanDetail, type ScanCoverage } from '~~/shared/scan';
import type { FindingView } from '~~/shared/findings';
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import FixFirstList from '~/components/dashboard/FixFirstList.vue';
import ScoreRing from '~/components/dashboard/ScoreRing.vue';
import SectionCoverageGrid from '~/components/dashboard/SectionCoverageGrid.vue';
import SeverityBar from '~/components/dashboard/SeverityBar.vue';
import ScanTable from '~/components/dashboard/ScanTable.vue';
import TrendSparkline from '~/components/dashboard/TrendSparkline.vue';
import AppIcon from '~/components/ui/AppIcon.vue';
import DsBadge from '~/components/ds/DsBadge.vue';

const props = defineProps<{
  stats: { label: string; value: string | number }[];
  latestScan:
    | (Pick<ScanDetail, 'id' | 'status' | 'score' | 'grade' | 'coverage' | 'repository'> &
        Partial<ScanDetail>)
    | null;
  counts: ScanCounts;
  sections: {
    code: string;
    title: string;
    state: 'ready' | 'partial' | 'at_risk';
    controls: number;
  }[];
  findings: FindingView[];
  health: string;
  recentScans?: import('~~/shared/scan').ScanSummary[];
  trend?: number[];
}>();

const coverage = computed(() => coverageFor((props.latestScan?.coverage ?? {}) as ScanCoverage));
const healthTone = computed(() =>
  props.health === 'ok' || props.health === 'healthy' ? 'low' : 'high',
);
</script>

<template>
  <div class="min-w-0">
    <DashboardPageHeader
      title="Overview"
      subtitle="Readiness drawn from real repository evidence, with coverage stated."
    >
      <template #actions>
        <NuxtLink
          to="/app/scans?new=1"
          class="bg-brand-500 text-ink-50 hover:bg-brand-600 focus-visible:ring-brand-500 inline-flex items-center gap-2 rounded-[var(--radius-control)] px-4 py-2 text-sm font-medium shadow-[var(--shadow-card)] transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <AppIcon name="plus" :size="16" />
          New scan
        </NuxtLink>
      </template>
    </DashboardPageHeader>

    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <section
        v-for="stat in stats"
        :key="stat.label"
        class="bg-surface border-ink-200 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)]"
      >
        <p class="text-ink-500 text-sm">{{ stat.label }}</p>
        <p class="text-ink-900 mt-3 font-mono text-3xl font-semibold tracking-tight tabular-nums">
          {{ stat.value }}
        </p>
      </section>
    </div>

    <div class="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <section
        class="bg-surface border-ink-200 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] lg:p-6"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-ink-900 text-lg font-semibold tracking-tight">Readiness overview</h2>
          <DsBadge :tone="coverage.state === 'full' ? 'low' : 'medium'">
            {{ coverage.state === 'full' ? 'Full coverage' : 'Partial coverage' }}
          </DsBadge>
        </div>

        <div class="mt-5 flex flex-col gap-6 sm:flex-row sm:items-center">
          <ScoreRing
            v-if="latestScan"
            :score="latestScan.score"
            :grade="latestScan.grade"
            :coverage="coverage"
          />
          <p v-else class="text-ink-500 text-sm">
            No completed scan yet — start one to see readiness evidence.
          </p>

          <dl class="grid min-w-0 flex-1 gap-3">
            <div class="flex items-center justify-between gap-3">
              <dt class="text-ink-500 text-sm">Scanner health</dt>
              <dd class="flex items-center gap-2">
                <span
                  class="h-2 w-2 rounded-full"
                  :class="healthTone === 'low' ? 'bg-status-compliant-text' : 'bg-risk-high-solid'"
                  aria-hidden="true"
                />
                <span class="font-mono text-sm">{{ health }}</span>
              </dd>
            </div>
            <div v-if="latestScan?.repository" class="flex items-center justify-between gap-3">
              <dt class="text-ink-500 text-sm">Repository</dt>
              <dd class="text-ink-800 truncate font-mono text-sm">
                {{ latestScan.repository.fullName }}
              </dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-ink-500 text-sm">Not assessed by code</dt>
              <dd class="text-ink-800 font-mono text-sm tabular-nums">
                {{ latestScan?.assessment?.unknownControls?.length ?? '—' }}
              </dd>
            </div>
          </dl>
        </div>

        <TrendSparkline v-if="trend" :values="trend" class="mt-5" />
      </section>

      <section
        class="bg-surface border-ink-200 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] lg:p-6"
      >
        <h2 class="text-ink-900 text-lg font-semibold tracking-tight">Finding severity</h2>
        <SeverityBar :counts="counts" class="mt-4" />
      </section>
    </div>

    <div class="mt-6 grid gap-6 xl:grid-cols-2">
      <SectionCoverageGrid :sections="sections" />
      <FixFirstList :findings="findings" :limit="5" />
    </div>

    <div v-if="recentScans?.length" class="mt-6 min-w-0">
      <ScanTable
        :scans="recentScans"
        :can-submit="false"
        :show-filters="false"
        :pagination="{ page: 1, pageSize: 5, totalItems: recentScans.length, totalPages: 1 }"
        status=""
      />
    </div>
  </div>
</template>
