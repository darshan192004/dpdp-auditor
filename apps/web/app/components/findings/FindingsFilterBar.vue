<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';

import {
  FINDING_SCANNERS,
  FINDING_SEVERITIES,
  FINDING_STATUSES,
  type FindingScanner,
  type FindingSeverity,
  type FindingStatus,
  type FindingsFilters,
} from '~~/shared/findings';
import { hasActiveFilters } from '~~/shared/findings-query';
import AppIcon from '../ui/AppIcon.vue';

const props = withDefaults(defineProps<{ filters: FindingsFilters; totalItems?: number }>(), {
  totalItems: 0,
});

const emit = defineEmits<{ update: [patch: Partial<FindingsFilters>]; clear: [] }>();

const SEVERITY_LABELS: Record<FindingSeverity, string> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  info: 'Info',
};

const SCANNER_LABELS: Record<FindingScanner, string> = {
  semgrep: 'Semgrep',
  checkov: 'Checkov',
  gitleaks: 'Gitleaks',
};

const STATUS_LABELS: Record<FindingStatus, string> = {
  open: 'Open',
  false_positive: 'False positive',
  accepted_risk: 'Accepted risk',
  fixed: 'Fixed',
  reopened: 'Reopened',
};

const active = computed(() => hasActiveFilters(props.filters));
const countLabel = computed(
  () => `${props.totalItems} ${props.totalItems === 1 ? 'finding' : 'findings'}`,
);

const search = ref(props.filters.q);
let debounce: ReturnType<typeof setTimeout> | undefined;

// Keep the box in step when the URL changes underneath us (Clear filters, back).
watch(
  () => props.filters.q,
  (value) => {
    if (value !== search.value) search.value = value;
  },
);

function scheduleSearch(): void {
  if (debounce !== undefined) clearTimeout(debounce);
  debounce = setTimeout(() => emit('update', { q: search.value.trim() }), 300);
}

function applySearch(): void {
  if (debounce !== undefined) clearTimeout(debounce);
  emit('update', { q: search.value.trim() });
}

onBeforeUnmount(() => {
  if (debounce !== undefined) clearTimeout(debounce);
});

const section = ref(props.filters.section[0] ?? '');

watch(
  () => props.filters.section,
  (value) => {
    const next = value[0] ?? '';
    if (next !== section.value) section.value = next;
  },
);

function applySection(): void {
  const value = section.value.trim();
  if (value === (props.filters.section[0] ?? '')) return;
  emit('update', { section: value === '' ? [] : [value] });
}

function toggle<T>(current: T[], value: T): T[] {
  return current.includes(value) ? current.filter((item) => item !== value) : [...current, value];
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex flex-wrap items-center gap-3">
      <div class="relative min-w-[200px] flex-1">
        <AppIcon
          name="search"
          :size="16"
          class="text-text-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
        />
        <input
          v-model="search"
          type="search"
          aria-label="Search findings"
          placeholder="Search finding title or file path..."
          class="border-outline-strong bg-canvas text-on-surface placeholder:text-text-muted focus:border-secondary focus:ring-teal-light text-body-sm w-full rounded-[var(--radius-control)] border py-2 pr-3 pl-9 transition-shadow duration-[var(--motion-fast)] focus:ring-2 focus:outline-none"
          @input="scheduleSearch"
          @keydown.enter.prevent="applySearch"
        />
      </div>

      <label class="sr-only" for="findings-section-filter">DPDPA section</label>
      <input
        id="findings-section-filter"
        v-model="section"
        name="section"
        type="text"
        inputmode="text"
        placeholder="Section: All"
        aria-label="DPDPA section"
        class="border-outline-strong bg-surface text-on-surface placeholder:text-text-muted focus:border-secondary focus:ring-teal-light text-body-sm w-40 rounded-[var(--radius-control)] border px-3 py-2 font-mono transition-shadow duration-[var(--motion-fast)] focus:ring-2 focus:outline-none"
        @keydown.enter.prevent="applySection"
        @blur="applySection"
      />

      <button
        v-if="active"
        type="button"
        class="border-outline-strong bg-surface text-on-surface hover:bg-surface-secondary focus-visible:ring-secondary text-label-md inline-flex items-center gap-1 rounded-[var(--radius-control)] border px-3 py-2 transition-colors focus-visible:ring-2 focus-visible:outline-none"
        @click="emit('clear')"
      >
        <AppIcon name="x" :size="14" />
        Clear filters
      </button>

      <span
        class="border-outline text-text-secondary text-mono-sm rounded-full border px-3 py-1 font-mono whitespace-nowrap tabular-nums"
        role="status"
        aria-live="polite"
      >
        {{ countLabel }}
      </span>
    </div>

    <div class="flex flex-wrap items-start gap-x-5 gap-y-2">
      <fieldset class="flex flex-wrap items-center gap-1.5">
        <legend class="text-text-muted text-label-md float-left mr-1">Severity</legend>
        <button
          v-for="severity in FINDING_SEVERITIES"
          :key="severity"
          type="button"
          :aria-pressed="filters.severity.includes(severity)"
          class="focus-visible:ring-secondary text-label-md rounded-[var(--radius-pill)] border px-3 py-1 transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none"
          :class="
            filters.severity.includes(severity)
              ? 'border-secondary bg-secondary text-on-secondary'
              : 'border-outline-strong text-text-secondary hover:bg-surface-secondary bg-surface'
          "
          @click="emit('update', { severity: toggle(filters.severity, severity) })"
        >
          {{ SEVERITY_LABELS[severity] }}
        </button>
      </fieldset>

      <fieldset class="flex flex-wrap items-center gap-1.5">
        <legend class="text-text-muted text-label-md float-left mr-1">Scanner</legend>
        <button
          v-for="scanner in FINDING_SCANNERS"
          :key="scanner"
          type="button"
          :aria-pressed="filters.scanner.includes(scanner)"
          class="focus-visible:ring-secondary text-label-md rounded-[var(--radius-pill)] border px-3 py-1 transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none"
          :class="
            filters.scanner.includes(scanner)
              ? 'border-secondary bg-secondary text-on-secondary'
              : 'border-outline-strong text-text-secondary hover:bg-surface-secondary bg-surface'
          "
          @click="emit('update', { scanner: toggle(filters.scanner, scanner) })"
        >
          {{ SCANNER_LABELS[scanner] }}
        </button>
      </fieldset>

      <fieldset class="flex flex-wrap items-center gap-1.5">
        <legend class="text-text-muted text-label-md float-left mr-1">Status</legend>
        <button
          v-for="status in FINDING_STATUSES"
          :key="status"
          type="button"
          :aria-pressed="filters.status.includes(status)"
          class="focus-visible:ring-secondary text-label-md rounded-[var(--radius-pill)] border px-3 py-1 transition-colors focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none"
          :class="
            filters.status.includes(status)
              ? 'border-secondary bg-secondary text-on-secondary'
              : 'border-outline-strong text-text-secondary hover:bg-surface-secondary bg-surface'
          "
          @click="emit('update', { status: toggle(filters.status, status) })"
        >
          {{ STATUS_LABELS[status] }}
        </button>
      </fieldset>
    </div>
  </div>
</template>
