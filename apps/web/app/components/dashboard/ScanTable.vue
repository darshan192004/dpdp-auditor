<script setup lang="ts">
import { computed } from 'vue';

import StatusChip from './StatusChip.vue';
import {
  SCAN_STATUSES,
  SCAN_STATUS_LABELS,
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
  }>(),
  { loading: false, canSubmit: true, showFilters: true },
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
</script>

<template>
  <section
    aria-labelledby="scans-table-heading"
    class="bg-surface border-ink-200 min-w-0 overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
  >
    <div class="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <h2 id="scans-table-heading" class="text-ink-900 text-lg font-semibold tracking-tight">
        Scan history
      </h2>
      <button
        v-if="canSubmit"
        type="button"
        data-action="new-scan"
        class="bg-brand-500 text-ink-50 hover:bg-brand-600 focus-visible:ring-brand-500 inline-flex items-center rounded-[var(--radius-control)] px-3 py-1.5 text-sm font-medium transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        @click="emit('newScan')"
      >
        + New scan
      </button>
    </div>

    <div
      v-if="showFilters"
      class="border-ink-200 flex flex-wrap gap-2 border-t px-5 py-3"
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
            ? 'bg-brand-500 text-ink-50 border-brand-500'
            : 'bg-surface text-ink-600 border-ink-200 hover:border-ink-300'
        "
        class="rounded-[var(--radius-pill)] border px-2.5 py-1 font-mono text-[11px] transition-colors duration-[var(--motion-fast)] disabled:opacity-40"
        @click="emit('update:status', option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <div v-if="loading" role="status" class="text-ink-500 px-5 py-6 text-sm">Loading scans.</div>
    <p v-else-if="scans.length === 0" class="text-ink-500 px-5 py-6 text-sm">No scans yet.</p>
    <div v-else class="border-ink-200 overflow-x-auto border-t">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead
          class="bg-surface-raised text-ink-500 font-mono text-[11px] tracking-wider uppercase"
        >
          <tr>
            <th class="px-5 py-2.5 font-medium">Repository</th>
            <th class="px-5 py-2.5 font-medium">Status</th>
            <th class="px-5 py-2.5 font-medium">Score</th>
            <th class="px-5 py-2.5 font-medium">When</th>
          </tr>
        </thead>
        <tbody class="divide-ink-200 divide-y">
          <tr
            v-for="scan in scans"
            :key="scan.id"
            class="hover:bg-surface-raised transition-colors duration-[var(--motion-fast)]"
          >
            <td class="px-5 py-2.5">
              <NuxtLink
                :to="`/app/scans/${scan.id}`"
                class="text-brand-600 hover:text-brand-700 font-mono text-sm hover:underline"
              >
                {{ scan.repositoryFullName }}
              </NuxtLink>
            </td>
            <td class="px-5 py-2.5"><StatusChip :status="scan.status" /></td>
            <td class="px-5 py-2.5 font-mono tabular-nums">
              {{ scan.score === null ? '—' : formatScore(scan.score) }}
            </td>
            <td class="text-ink-500 px-5 py-2.5 font-mono text-xs">{{ when(scan.createdAt) }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <nav
      v-if="pages.length > 1"
      class="border-ink-200 flex flex-wrap gap-2 border-t px-5 py-3"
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
            ? 'text-ink-50 bg-brand-500 border-brand-500'
            : 'bg-surface text-ink-600 border-ink-200 hover:border-ink-300'
        "
        class="rounded-[var(--radius-control)] border px-2 py-1 font-mono text-xs transition-colors duration-[var(--motion-fast)]"
        @click="emit('update:page', page)"
      >
        {{ page }}
      </button>
    </nav>
  </section>
</template>
