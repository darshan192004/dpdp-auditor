<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import SeverityBar from '~/components/dashboard/SeverityBar.vue';
import FindingDrawer from '~/components/findings/FindingDrawer.vue';
import FindingsFilterBar from '~/components/findings/FindingsFilterBar.vue';
import FindingsTable from '~/components/findings/FindingsTable.vue';
import DsSkeleton from '~/components/ds/DsSkeleton.vue';
import type {
  FindingSort,
  FindingStatus,
  FindingView,
  FindingsFilters,
  FindingsPagination,
} from '~~/shared/findings';

// The four core props (findings, pagination, selected, loading) are the
// presentational contract; filters/sort/role/triaging let the page delegate
// the workbench controls while owning all state and mutations.
const props = withDefaults(
  defineProps<{
    findings: FindingView[];
    pagination: FindingsPagination;
    selected: FindingView | null;
    filters: FindingsFilters;
    sort: FindingSort;
    role: string;
    loading?: boolean;
    triaging?: boolean;
  }>(),
  { loading: false, triaging: false },
);

const emit = defineEmits<{
  select: [finding: FindingView];
  close: [];
  triage: [draft: { status: FindingStatus; note?: string; externalUrl?: string }];
  'bulk-triage': [draft: { status: FindingStatus; ids: string[] }];
  'update:filters': [patch: Partial<FindingsFilters>];
  clear: [];
  'update:sort': [sort: FindingSort];
  'update:page': [page: number];
  'update:pageSize': [pageSize: number];
}>();

const selectedIds = ref<string[]>([]);

// Selection is page-scoped: drop ids that scrolled out of the current result.
watch(
  () => props.findings,
  (next) => {
    const live = new Set(next.map((finding) => finding.id));
    selectedIds.value = selectedIds.value.filter((id) => live.has(id));
  },
);

function toggleSelect(id: string): void {
  selectedIds.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((candidate) => candidate !== id)
    : [...selectedIds.value, id];
}

function toggleSelectAll(): void {
  selectedIds.value =
    props.findings.length > 0 &&
    props.findings.every((finding) => selectedIds.value.includes(finding.id))
      ? []
      : props.findings.map((finding) => finding.id);
}

/**
 * Accept-risk and false-positive bulk dispositions both require a written
 * justification, so those buttons open the drawer for a single, documented
 * decision instead of silently hiding risk across the selection.
 */
function openFirstSelected(): void {
  const first = props.findings.find((finding) => selectedIds.value.includes(finding.id));
  if (first) emit('select', first);
}

function bulkFix(): void {
  if (selectedIds.value.length === 0) return;
  emit('bulk-triage', { status: 'fixed', ids: [...selectedIds.value] });
}

const counts = computed(() => ({
  critical: props.findings.filter((finding) => finding.severity === 'critical').length,
  high: props.findings.filter((finding) => finding.severity === 'high').length,
  medium: props.findings.filter((finding) => finding.severity === 'medium').length,
  low: props.findings.filter((finding) => finding.severity === 'low').length,
  info: props.findings.filter((finding) => finding.severity === 'info').length,
  total: props.findings.length,
  open: props.findings.filter(
    (finding) => finding.status === 'open' || finding.status === 'reopened',
  ).length,
  fixed: props.findings.filter((finding) => finding.status === 'fixed').length,
}));
</script>

<template>
  <div class="surface-enter min-w-0">
    <div class="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div class="min-w-0">
        <h1 class="text-on-surface font-headline text-headline-lg">
          Security &amp; Privacy Findings
        </h1>
        <p
          class="text-text-secondary text-body-sm mt-1 tabular-nums"
          role="status"
          aria-live="polite"
        >
          <strong class="text-on-surface">{{ pagination.totalItems }}</strong> total ·
          <strong class="text-on-surface">{{ counts.open }}</strong> open ·
          <strong class="text-critical-text">{{ counts.critical }}</strong> critical ·
          <strong class="text-success-text">{{ counts.fixed }}</strong> fixed
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 self-start">
        <span
          class="bg-teal-light text-on-teal-light text-mono-sm rounded-full px-3 py-1 font-mono"
        >
          URL-persisted filters
        </span>
      </div>
    </div>

    <div
      class="bg-surface border-outline surface-enter surface-enter-delay-1 card-elevate rounded-[var(--radius-card)] border p-4 shadow-[var(--shadow-card)]"
    >
      <SeverityBar :counts="counts" />
      <p v-if="selected" class="text-text-muted text-mono-sm mt-2 font-mono">
        Selected evidence · {{ selected.evidence.hash }}
      </p>
    </div>

    <FindingsFilterBar
      :filters="filters"
      :total-items="pagination.totalItems"
      class="surface-enter surface-enter-delay-1 border-outline bg-surface mt-4 rounded-[var(--radius-card)] border p-4"
      @update="emit('update:filters', $event)"
      @clear="emit('clear')"
    />

    <div
      v-if="selectedIds.length > 0"
      class="bg-primary text-on-primary surface-enter px-lg py-sm mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)]"
      role="region"
      aria-label="Bulk actions"
    >
      <span class="text-body-sm font-medium">
        {{ selectedIds.length }} {{ selectedIds.length === 1 ? 'finding' : 'findings' }} selected
      </span>
      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          class="bg-secondary text-on-secondary text-label-md focus-visible:ring-on-primary px-md py-xs focus-visible:ring-offset-primary rounded-[var(--radius-control)] transition-opacity duration-[var(--motion-fast)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          @click="bulkFix"
        >
          Mark as fixed
        </button>
        <button
          type="button"
          class="bg-primary-slate text-on-primary text-label-md focus-visible:ring-on-primary px-md py-xs focus-visible:ring-offset-primary rounded-[var(--radius-control)] transition-opacity duration-[var(--motion-fast)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          title="Accept risk needs a note; opens the first selected finding"
          @click="openFirstSelected"
        >
          Accept risk
        </button>
        <button
          type="button"
          class="bg-primary-slate text-on-primary text-label-md focus-visible:ring-on-primary px-md py-xs focus-visible:ring-offset-primary rounded-[var(--radius-control)] transition-opacity duration-[var(--motion-fast)] hover:opacity-90 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          title="False positive needs a note; opens the first selected finding"
          @click="openFirstSelected"
        >
          False positive
        </button>
        <button
          type="button"
          class="text-on-primary/80 hover:text-on-primary text-label-md focus-visible:ring-on-primary px-sm py-xs focus-visible:ring-offset-primary rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          @click="selectedIds = []"
        >
          Clear
        </button>
      </div>
    </div>

    <DsSkeleton v-if="loading" class="mt-4 h-64" />
    <FindingsTable
      v-else
      :findings="findings"
      :pagination="pagination"
      :sort="sort"
      :selected-id="selected?.id ?? null"
      :selected-ids="selectedIds"
      @select="emit('select', $event)"
      @toggle-select="toggleSelect"
      @toggle-select-all="toggleSelectAll"
      @update:sort="emit('update:sort', $event)"
      @update:page="emit('update:page', $event)"
      @update:page-size="emit('update:pageSize', $event)"
      @clear="emit('clear')"
    />

    <FindingDrawer
      :finding="selected"
      :open="selected !== null"
      :role="role"
      :submitting="triaging"
      @update:open="!$event && emit('close')"
      @triage="emit('triage', $event)"
    />
  </div>
</template>
