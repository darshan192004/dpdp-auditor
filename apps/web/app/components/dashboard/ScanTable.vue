<script setup lang="ts">
import { computed } from 'vue';

import StatusChip from './StatusChip.vue';
import {
  SCAN_STATUSES,
  SCAN_STATUS_LABELS,
  formatDuration,
  formatScore,
  formatTimestamp,
  type ScanListPage,
  type ScanStatus,
  type ScanSummary,
} from '~~/shared/scan';

const props = withDefaults(
  defineProps<{
    scans: ScanSummary[];
    pagination: ScanListPage['pagination'];
    status: ScanStatus | '';
    loading?: boolean;
    canSubmit?: boolean;
    showFilters?: boolean;
    showId?: boolean;
    title?: string;
    viewAllHref?: string;
  }>(),
  {
    loading: false,
    canSubmit: true,
    showFilters: true,
    showId: false,
    title: 'Scan history',
    viewAllHref: '',
  },
);

const emit = defineEmits<{
  'update:status': [value: ScanStatus | ''];
  'update:page': [page: number];
  newScan: [];
}>();

const options = [
  { value: '' as const, label: 'All' },
  ...SCAN_STATUSES.map((s) => ({ value: s, label: SCAN_STATUS_LABELS[s] })),
];
const pages = computed(() =>
  Array.from(
    { length: Math.min(5, props.pagination.totalPages) },
    (_, i) => Math.max(1, Math.min(props.pagination.page - 2, props.pagination.totalPages - 4)) + i,
  ),
);
// Deterministic UTC string: toLocaleDateString differs between server and
// browser locales and caused a hydration mismatch on first paint.
const when = (iso: string) => formatTimestamp(iso);
const duration = (scan: ScanSummary) => {
  if (!scan.completedAt) return scan.status === 'completed' ? '—' : 'In progress';
  const ms = new Date(scan.completedAt).getTime() - new Date(scan.createdAt).getTime();
  return Number.isFinite(ms) && ms >= 0 ? formatDuration(ms) : '—';
};
</script>

<template>
  <section
    aria-labelledby="scans-table-heading"
    class="bg-surface border-outline max-w-full min-w-0 overflow-hidden rounded-[var(--radius-card)] border"
  >
    <div
      class="bg-surface-secondary border-outline px-lg py-md flex flex-wrap items-center justify-between gap-3 border-b"
    >
      <h2 id="scans-table-heading" class="text-on-surface text-title-lg font-title">
        {{ title }}
      </h2>
      <NuxtLink
        v-if="viewAllHref"
        :to="viewAllHref"
        class="text-secondary text-label-md hover:underline"
      >
        All scans
      </NuxtLink>
      <button
        v-else-if="canSubmit"
        type="button"
        data-action="new-scan"
        class="bg-primary text-on-primary hover:bg-primary-slate focus-visible:ring-secondary text-label-lg px-lg inline-flex items-center gap-2 rounded-[var(--radius-control)] py-2 transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        @click="emit('newScan')"
      >
        <span class="material-symbols-outlined" :style="{ fontSize: '18px' }" aria-hidden="true"
          >add_circle</span
        >
        New scan
      </button>
    </div>

    <div
      v-if="showFilters"
      class="border-outline px-lg flex flex-wrap items-center gap-2 border-b py-3"
      role="group"
      aria-label="Filter scans by status"
    >
      <button
        v-for="option in options"
        :key="option.value"
        type="button"
        :data-status-filter="option.value || 'all'"
        :aria-pressed="status === option.value"
        :disabled="loading"
        :class="
          status === option.value
            ? 'bg-secondary text-on-secondary border-secondary'
            : 'bg-surface text-text-secondary border-outline-strong hover:border-outline'
        "
        class="text-label-md rounded-full border px-3 py-1 transition-colors duration-[var(--motion-fast)] disabled:opacity-40"
        @click="emit('update:status', option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <div v-if="loading" role="status" class="text-text-muted px-lg text-body-md py-6">
      Loading scans.
    </div>
    <p v-else-if="scans.length === 0" class="text-text-muted px-lg text-body-md py-6">
      No scans yet.
    </p>
    <div v-else class="border-outline overflow-x-auto">
      <table class="w-full min-w-[640px] border-collapse text-left">
        <thead class="bg-surface-secondary border-outline text-text-secondary border-b">
          <tr>
            <th v-if="showId" scope="col" class="text-label-md px-lg py-md font-medium">Scan ID</th>
            <th scope="col" class="text-label-md px-lg py-md font-medium">Repository</th>
            <th scope="col" class="text-label-md px-lg py-md font-medium">Status</th>
            <th scope="col" class="text-label-md px-lg py-md font-medium">Score</th>
            <th scope="col" class="text-label-md px-lg py-md font-medium">Findings</th>
            <th v-if="showId" scope="col" class="text-label-md px-lg py-md font-medium">
              Duration
            </th>
            <th scope="col" class="text-label-md px-lg py-md font-medium">Scan date</th>
            <th scope="col" class="text-label-md px-lg py-md text-right font-medium">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-outline divide-y">
          <tr
            v-for="scan in scans"
            :key="scan.id"
            class="hover:bg-canvas transition-colors duration-[var(--motion-fast)]"
          >
            <td v-if="showId" class="px-lg py-md text-secondary text-mono-sm font-mono">
              {{ scan.id.slice(0, 12) }}
            </td>
            <td class="px-lg py-md">
              <NuxtLink
                :to="`/app/scans/${scan.id}`"
                class="text-on-surface hover:text-brand-700 text-mono-sm font-mono hover:underline"
              >
                {{ scan.repositoryFullName }}
              </NuxtLink>
            </td>
            <td class="px-lg py-md"><StatusChip :status="scan.status" /></td>
            <td
              class="text-on-surface px-lg py-md text-mono-md font-mono font-semibold tabular-nums"
            >
              {{ scan.score === null ? '—' : formatScore(scan.score) }}
              <span v-if="scan.grade" class="text-text-secondary font-normal"
                >({{ scan.grade }})</span
              >
            </td>
            <td class="text-text-secondary px-lg py-md text-mono-sm font-mono tabular-nums">
              {{ scan.counts?.total ?? '—' }} open
            </td>
            <td
              v-if="showId"
              class="text-text-secondary px-lg py-md text-mono-sm font-mono tabular-nums"
            >
              {{ duration(scan) }}
            </td>
            <td class="text-text-muted px-lg py-md text-body-sm tabular-nums">
              {{ when(scan.createdAt) }}
            </td>
            <td class="px-lg py-md text-right">
              <NuxtLink
                :to="`/app/scans/${scan.id}`"
                class="text-secondary text-label-md hover:underline"
              >
                View report
              </NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <nav
      v-if="pages.length > 1"
      class="border-outline px-lg flex flex-wrap gap-2 border-t py-3"
      aria-label="Scan pages"
    >
      <button
        v-for="page in pages"
        :key="page"
        type="button"
        :data-page="page"
        :aria-current="page === pagination.page ? 'page' : undefined"
        :class="
          page === pagination.page
            ? 'text-on-secondary bg-secondary border-secondary'
            : 'bg-surface text-text-secondary border-outline-strong hover:border-outline'
        "
        class="text-label-md rounded-[var(--radius-control)] border px-2.5 py-1 font-mono transition-colors duration-[var(--motion-fast)]"
        @click="emit('update:page', page)"
      >
        {{ page }}
      </button>
    </nav>
  </section>
</template>
