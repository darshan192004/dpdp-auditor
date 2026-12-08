<script setup lang="ts">
import { computed } from 'vue';

import type { FindingSort, FindingView, FindingsPagination } from '~~/shared/findings';
import ConfidenceBadge from './ConfidenceBadge.vue';
import ScannerLabel from './ScannerLabel.vue';
import SeverityBadge from './SeverityBadge.vue';
import StatusBadge from './StatusBadge.vue';
import AppIcon from '../ui/AppIcon.vue';
import EmptyState from '../ui/EmptyState.vue';

const props = withDefaults(
  defineProps<{
    findings: FindingView[];
    pagination: FindingsPagination;
    sort: FindingSort;
    caption?: string;
    loading?: boolean;
    selectedId?: string | null;
    selectedIds?: string[];
  }>(),
  {
    caption: 'Findings for this scan',
    loading: false,
    selectedId: null,
    selectedIds: () => [],
  },
);

const emit = defineEmits<{
  select: [finding: FindingView];
  'toggle-select': [id: string];
  'toggle-select-all': [];
  'update:sort': [sort: FindingSort];
  'update:page': [page: number];
  'update:pageSize': [pageSize: number];
  clear: [];
}>();

const allSelected = computed(
  () => props.findings.length > 0 && props.findings.every((f) => props.selectedIds.includes(f.id)),
);

const severitySorted = computed(() => props.sort === '-severity');
const fileSorted = computed(() => props.sort === 'file' || props.sort === '-lineStart');
const fileDirection = computed(() => (props.sort === 'file' ? 'ascending' : 'descending'));

const start = computed(() =>
  props.pagination.totalItems === 0 || props.findings.length === 0
    ? 0
    : (props.pagination.page - 1) * props.pagination.pageSize + 1,
);
// Derive the end from the rows actually rendered so a short final page reports
// its real window instead of the page-size ceiling.
const end = computed(() =>
  props.findings.length === 0 ? 0 : start.value + props.findings.length - 1,
);
const hasPrevious = computed(() => props.pagination.page > 1);
const hasNext = computed(() => props.pagination.page < props.pagination.totalPages);

function toggleFileSort(): void {
  emit('update:sort', props.sort === 'file' ? '-lineStart' : 'file');
}

function changePageSize(event: Event): void {
  const value = Number((event.target as HTMLSelectElement).value);
  emit('update:pageSize', value);
}

function lineRange(finding: FindingView): string {
  return finding.lineStart === finding.lineEnd
    ? `${finding.lineStart}`
    : `${finding.lineStart}–${finding.lineEnd}`;
}
</script>

<template>
  <div
    class="bg-surface border-outline overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
  >
    <div v-if="!loading && findings.length === 0" class="p-4">
      <EmptyState
        title="No findings match these filters"
        description="Remove a filter, or search for a rule ID or message."
        action-label="Clear filters"
        icon="filter"
        @action="emit('clear')"
      />
    </div>

    <div v-else class="relative overflow-x-auto">
      <table
        class="w-full border-collapse text-left text-sm"
        :aria-busy="loading ? 'true' : undefined"
      >
        <caption class="sr-only">
          {{
            caption
          }}
        </caption>
        <thead class="bg-surface-secondary border-outline border-b">
          <tr>
            <th
              scope="col"
              class="text-text-secondary bg-surface-secondary px-md py-md text-label-md sticky top-0 left-0 z-20 w-32 font-medium"
              :aria-sort="severitySorted ? 'descending' : 'none'"
            >
              <div class="flex items-center gap-2">
                <input
                  type="checkbox"
                  class="border-outline-strong text-secondary focus-visible:ring-secondary h-4 w-4 shrink-0 rounded border focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                  aria-label="Select all findings on this page"
                  :checked="allSelected"
                  :disabled="findings.length === 0"
                  @change="emit('toggle-select-all')"
                />
                <button
                  type="button"
                  class="focus-visible:ring-secondary inline-flex items-center gap-1 rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                  @click="emit('update:sort', '-severity')"
                >
                  Severity
                  <AppIcon
                    :name="severitySorted ? 'chevron-right' : 'minus'"
                    :size="12"
                    class="text-text-muted"
                  />
                </button>
              </div>
            </th>
            <th scope="col" class="text-text-secondary px-md py-md text-label-md w-48 font-medium">
              Control
            </th>
            <th
              scope="col"
              class="text-text-secondary px-md py-md text-label-md min-w-64 font-medium"
              :aria-sort="fileSorted ? fileDirection : 'none'"
            >
              <button
                type="button"
                class="focus-visible:ring-secondary inline-flex items-center gap-1 rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                @click="toggleFileSort"
              >
                Finding
                <AppIcon
                  :name="fileSorted ? 'chevron-right' : 'minus'"
                  :size="12"
                  class="text-text-muted"
                />
              </button>
            </th>
            <th scope="col" class="text-text-secondary px-md py-md text-label-md w-28 font-medium">
              Scanner
            </th>
            <th scope="col" class="text-text-secondary px-md py-md text-label-md w-28 font-medium">
              Confidence
            </th>
            <th scope="col" class="text-text-secondary px-md py-md text-label-md w-32 font-medium">
              Status
            </th>
            <th scope="col" class="text-text-secondary px-md py-md text-label-md w-20 font-medium">
              <span class="sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody v-if="loading">
          <tr v-for="row in 6" :key="row">
            <td colspan="7" class="border-outline px-md py-md border-t">
              <div class="ds-skeleton h-4 rounded-[var(--radius-control)]" />
            </td>
          </tr>
        </tbody>

        <tbody v-else>
          <tr
            v-for="(finding, index) in findings"
            :id="`finding-row-${finding.id}`"
            :key="finding.id"
            tabindex="0"
            :aria-current="selectedId === finding.id ? 'true' : undefined"
            :aria-selected="selectedIds.includes(finding.id) ? 'true' : 'false'"
            :style="{ transitionDelay: `${Math.min(index, 19) * 20}ms` }"
            :class="
              selectedIds.includes(finding.id)
                ? 'bg-teal-light/30 hover:bg-teal-light/40'
                : 'hover:bg-surface-raised'
            "
            class="border-outline focus-visible:ring-secondary group cursor-pointer border-t align-top transition-[transform,opacity] duration-[var(--motion-base)] ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
            @click="emit('select', finding)"
            @keydown.enter.prevent="emit('select', finding)"
          >
            <td
              :class="
                selectedIds.includes(finding.id)
                  ? 'bg-teal-light/30'
                  : 'bg-surface group-hover:bg-canvas'
              "
              class="px-md py-md sticky left-0 z-10"
            >
              <div class="flex items-center gap-2">
                <input
                  type="checkbox"
                  class="border-outline-strong text-secondary focus-visible:ring-secondary h-4 w-4 shrink-0 rounded border focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                  :aria-label="`Select finding: ${finding.message}`"
                  :checked="selectedIds.includes(finding.id)"
                  @click.stop
                  @change="emit('toggle-select', finding.id)"
                />
                <SeverityBadge :severity="finding.severity" />
              </div>
            </td>
            <td class="px-md py-md">
              <span class="text-secondary text-mono-sm block font-mono">
                {{ finding.dpdpa?.code ?? 'Unmapped' }}
              </span>
              <span v-if="finding.dpdpa" class="text-text-secondary text-body-sm mt-0.5 block">
                {{ finding.dpdpa.title }}
              </span>
            </td>
            <td class="px-md py-md">
              <span class="text-on-surface text-body-sm line-clamp-2 block font-medium">{{
                finding.message
              }}</span>
              <span class="text-text-muted text-mono-sm mt-1 block font-mono">
                {{ finding.filePath }}:{{ lineRange(finding) }}
              </span>
            </td>
            <td class="px-md py-md">
              <ScannerLabel :scanner="finding.scanner" />
            </td>
            <td class="px-md py-md">
              <ConfidenceBadge :confidence="finding.confidence" />
            </td>
            <td class="px-md py-md">
              <StatusBadge :status="finding.status" />
            </td>
            <td class="px-md py-md">
              <button
                type="button"
                class="text-ink-600 hover:bg-surface-raised hover:text-ink-900 focus-visible:ring-secondary inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                :aria-label="`Open finding: ${finding.message}`"
                @click.stop="emit('select', finding)"
              >
                <AppIcon name="chevron-right" :size="16" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div
      v-if="!loading && pagination.totalItems > 0 && findings.length > 0"
      class="border-outline text-text-secondary px-md py-sm text-body-sm flex flex-wrap items-center justify-between gap-3 border-t"
    >
      <p class="tabular-nums">{{ start }}–{{ end }} of {{ pagination.totalItems }}</p>

      <div class="flex items-center gap-3">
        <label class="flex items-center gap-1.5">
          <span>Rows</span>
          <select
            :value="pagination.pageSize"
            class="border-outline text-ink-700 focus-visible:ring-secondary bg-surface rounded-[var(--radius-control)] border px-1.5 py-1 focus-visible:ring-2 focus-visible:outline-none"
            @change="changePageSize"
          >
            <option :value="25">25</option>
            <option :value="50">50</option>
            <option :value="100">100</option>
          </select>
        </label>

        <div class="flex items-center gap-1">
          <button
            type="button"
            class="border-outline focus-visible:ring-secondary bg-surface inline-flex items-center gap-1 rounded-[var(--radius-control)] border px-2 py-1 font-medium focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!hasPrevious"
            @click="emit('update:page', pagination.page - 1)"
          >
            <AppIcon name="chevron-left" :size="12" />
            Previous
          </button>
          <button
            type="button"
            class="border-outline focus-visible:ring-secondary bg-surface inline-flex items-center gap-1 rounded-[var(--radius-control)] border px-2 py-1 font-medium focus-visible:ring-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!hasNext"
            @click="emit('update:page', pagination.page + 1)"
          >
            Next
            <AppIcon name="chevron-right" :size="12" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
