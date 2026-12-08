<script setup lang="ts">
import { computed, ref } from 'vue';

import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsEmptyState from '~/components/ds/DsEmptyState.vue';
import RuleCard from '~/components/rules/RuleCard.vue';
import { ruleSections, rulesUrl, type RuleView } from '~~/shared/rules';

const props = withDefaults(
  defineProps<{
    rules: RuleView[];
    section?: string | null;
    loading?: boolean;
    error?: string | null;
  }>(),
  { section: null, loading: false, error: null },
);

const query = ref('');
const severity = ref<'all' | RuleView['severity']>('all');
const scanner = ref('all');

const sections = computed(() => ruleSections(props.rules));
const scanners = computed(() => [
  ...new Set(props.rules.flatMap((rule) => rule.mappings.map((mapping) => mapping.scanner))),
]);

const visible = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return props.rules.filter((rule) => {
    if (props.section !== null && rule.section !== props.section) return false;
    if (severity.value !== 'all' && rule.severity !== severity.value) return false;
    if (scanner.value !== 'all' && !rule.mappings.some((m) => m.scanner === scanner.value)) {
      return false;
    }
    if (needle === '') return true;
    return `${rule.code} ${rule.title} ${rule.summary} ${rule.section}`
      .toLowerCase()
      .includes(needle);
  });
});

function changeSection(event: Event): void {
  const value = (event.target as HTMLSelectElement).value;
  void navigateTo(rulesUrl({ section: value === '' ? null : value, scanner: null }));
}
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader
      title="DPDPA Rules Explorer"
      subtitle="Inspect every supported Digital Personal Data Protection Act obligation and how scanner rules map to it."
    />

    <section
      aria-label="Rule filters"
      class="bg-surface border-outline surface-enter surface-enter-delay-1 mt-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border p-4"
    >
      <label for="rule-search" class="sr-only">Search rules</label>
      <input
        id="rule-search"
        v-model="query"
        data-rule-search
        type="search"
        aria-label="Search rules"
        placeholder="Search rule code, title, or section..."
        class="bg-canvas text-on-surface border-outline-strong placeholder:text-text-muted focus:border-secondary focus:ring-teal-light text-body-sm px-md py-xs min-w-[220px] flex-1 rounded-[var(--radius-control)] border transition-shadow duration-[var(--motion-fast)] focus:ring-2 focus:outline-none"
      />
      <select
        :value="section ?? ''"
        aria-label="DPDPA Section"
        class="bg-surface text-on-surface border-outline-strong text-body-sm px-md py-xs rounded-[var(--radius-control)] border"
        @change="changeSection"
      >
        <option value="">All Sections</option>
        <option v-for="option in sections" :key="option.section" :value="option.section">
          {{ option.section }} {{ option.label }}
        </option>
      </select>
      <select
        v-model="scanner"
        aria-label="Scanner"
        class="bg-surface text-on-surface border-outline-strong text-body-sm px-md py-xs rounded-[var(--radius-control)] border"
      >
        <option value="all">All Scanners</option>
        <option v-for="name in scanners" :key="name" :value="name">{{ name }}</option>
      </select>
      <select
        v-model="severity"
        aria-label="Severity"
        class="bg-surface text-on-surface border-outline-strong text-body-sm px-md py-xs rounded-[var(--radius-control)] border"
      >
        <option value="all">All Severities</option>
        <option value="critical">Critical</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
        <option value="info">Info</option>
      </select>
    </section>

    <DsEmptyState
      v-if="!loading && !error && visible.length === 0"
      title="No rules found"
      class="mt-6"
    />
    <p v-else-if="loading" role="status" class="text-text-muted text-body-md mt-6">
      Loading rules…
    </p>
    <p v-else-if="error" role="alert" class="text-critical-text text-body-md mt-6">{{ error }}</p>
    <section v-else class="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
      <RuleCard
        v-for="(rule, index) in visible"
        :key="rule.code"
        :rule="rule"
        class="surface-enter"
        :style="{ animationDelay: `${Math.min(index, 8) * 70}ms` }"
      />
    </section>
  </div>
</template>
