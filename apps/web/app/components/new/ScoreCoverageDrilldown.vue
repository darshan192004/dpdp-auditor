<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsBadge from '~/components/ds/DsBadge.vue';
import DsCard from '~/components/ds/DsCard.vue';
import type { FindingSeverity } from '~~/shared/findings';

defineProps<{
  score: number | null;
  grade: string | null;
  coverage: string;
  sections: { code: string; title: string; score: number | null }[];
  findings: { id: string; severity: FindingSeverity; message: string }[];
  coverageNote?: string | null;
}>();
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader
      title="Score and coverage"
      subtitle="How the readiness score was assembled from section evidence."
    />

    <DsCard class="surface-enter surface-enter-delay-1 mt-6">
      <div class="flex flex-wrap items-end gap-4">
        <span class="text-ink-900 font-mono text-4xl leading-none font-semibold tabular-nums">
          {{ score === null ? '—' : score.toFixed(1) }}
        </span>
        <DsBadge :tone="coverage === 'full' ? 'low' : 'medium'">{{ grade ?? '-' }}</DsBadge>
        <span class="text-ink-500 font-mono text-xs">coverage: {{ coverage }}</span>
      </div>
      <p v-if="coverageNote" class="text-risk-medium-text mt-3 text-sm">{{ coverageNote }}</p>
    </DsCard>

    <h2 class="text-ink-900 mt-8 text-xl font-semibold tracking-tight">Section scores</h2>
    <DsCard class="mt-3">
      <ul class="divide-outline divide-y">
        <li
          v-for="section in sections"
          :key="section.code"
          class="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0"
        >
          <span class="text-ink-700 min-w-0 font-mono text-xs">
            {{ section.code }} · {{ section.title }}
          </span>
          <span class="text-ink-900 font-mono text-sm tabular-nums">
            {{ section.score === null ? '—' : section.score.toFixed(1) }}
          </span>
        </li>
      </ul>
      <p v-if="sections.length === 0" class="text-ink-500 text-sm">No section scores yet.</p>
    </DsCard>

    <h2 class="text-ink-900 mt-8 text-xl font-semibold tracking-tight">Contributing findings</h2>
    <DsCard class="mt-3">
      <ul class="divide-outline divide-y">
        <li
          v-for="finding in findings"
          :key="finding.id"
          class="flex flex-wrap items-start gap-3 py-2.5 first:pt-0 last:pb-0"
        >
          <DsBadge :tone="finding.severity">{{ finding.severity }}</DsBadge>
          <span class="text-ink-800 min-w-0 flex-1 text-sm break-words">{{ finding.message }}</span>
        </li>
      </ul>
      <p v-if="findings.length === 0" class="text-ink-500 text-sm">
        No findings contributed to this score.
      </p>
    </DsCard>
  </div>
</template>
