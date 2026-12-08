<script setup lang="ts">
import { computed } from 'vue';

import {
  formatScore,
  SECTION_STATUS_LABELS,
  type ScanSectionRow,
  type SectionStatus,
} from '~~/shared/scan';

const props = defineProps<{
  scanId: string;
  rows: ScanSectionRow[];
}>();

const STATUS_CLASSES: Record<SectionStatus, string> = {
  safeguard_evidence: 'bg-success-bg text-success-text border-success-border',
  partial_evidence: 'bg-medium-bg text-medium-text border-medium-border',
  gap_evidence: 'bg-critical-bg text-critical-text border-critical-border',
  not_assessed: 'bg-neutral-bg text-neutral-text border-neutral-border',
};

const SCORE_CLASSES: Record<SectionStatus, string> = {
  safeguard_evidence: 'text-success-text',
  partial_evidence: 'text-medium-text',
  gap_evidence: 'text-critical-text',
  not_assessed: 'text-ink-500 text-text-muted',
};

const BAR_CLASSES: Record<SectionStatus, string> = {
  safeguard_evidence: 'bg-success',
  partial_evidence: 'bg-medium',
  gap_evidence: 'bg-critical',
  not_assessed: 'bg-transparent',
};

const rowsWithLink = computed(() =>
  props.rows.map((row) => ({
    ...row,
    to: { path: `/app/scans/${props.scanId}/findings`, query: { section: row.section } },
  })),
);
</script>

<template>
  <section
    aria-labelledby="sections-heading"
    class="bg-surface border-outline overflow-hidden rounded-[var(--radius-card)] border"
  >
    <div
      class="border-outline px-xl py-lg flex flex-wrap items-baseline justify-between gap-2 border-b"
    >
      <h2 id="sections-heading" class="text-on-surface text-title-lg font-title">
        DPDPA Section breakdown
      </h2>
      <p class="text-text-muted text-body-sm">Sorted by lowest score first</p>
    </div>

    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-left">
        <caption class="sr-only">
          DPDPA section scores, sorted from lowest to highest. Selecting a section opens its
          findings.
        </caption>
        <thead class="bg-surface-secondary border-outline border-b">
          <tr>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              Section
            </th>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              Score
            </th>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              Risk status
            </th>
          </tr>
        </thead>
        <tbody class="divide-outline divide-y">
          <tr
            v-for="row in rowsWithLink"
            :key="row.section"
            class="hover:bg-canvas transition-colors"
            :class="
              row.status === 'not_assessed' ? 'text-ink-500 text-text-muted' : 'text-on-surface'
            "
          >
            <td class="px-lg py-md font-medium">
              <NuxtLink
                :to="row.to"
                class="focus-visible:ring-brand-500 inline-flex items-baseline gap-2 rounded-[var(--radius-control)] underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                <span class="text-secondary mr-2 font-mono">{{ row.section }}</span>
                <span>{{ row.label }}</span>
              </NuxtLink>
            </td>
            <td
              class="px-lg py-md font-mono font-semibold tabular-nums"
              :class="SCORE_CLASSES[row.status]"
            >
              {{ formatScore(row.score) }}
            </td>
            <td class="px-lg py-md">
              <div class="flex items-center gap-2">
                <span
                  class="bg-surface-secondary h-1.5 w-20 overflow-hidden rounded-full"
                  aria-hidden="true"
                >
                  <span
                    class="bar-grow block h-full"
                    :class="BAR_CLASSES[row.status]"
                    :style="{ width: `${row.score ?? 0}%` }"
                  />
                </span>
                <span
                  class="text-label-md inline-flex items-center rounded-full border px-2 py-1 whitespace-nowrap"
                  :class="STATUS_CLASSES[row.status]"
                >
                  {{ SECTION_STATUS_LABELS[row.status] }}
                </span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
