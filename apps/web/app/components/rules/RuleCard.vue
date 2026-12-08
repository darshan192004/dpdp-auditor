<script setup lang="ts">
import { computed } from 'vue';

import type { RuleView } from '~~/shared/rules';
import { ruleSectionLabel, ruleWeightLabel } from '~~/shared/rules';
import SeverityBadge from '../findings/SeverityBadge.vue';

const props = defineProps<{ rule: RuleView }>();

const scanners = computed(() => [
  ...new Set(props.rule.mappings.map((mapping) => mapping.scanner)),
]);

const scannerList = computed(() =>
  scanners.value.length > 0 ? scanners.value.join(', ') : 'No scanner mapping',
);

const mappingLabel = computed(() => {
  const count = props.rule.mappings.length;
  return `${count} ${count === 1 ? 'scanner rule' : 'scanner rules'}`;
});
</script>

<template>
  <NuxtLink
    :to="`/app/rules/${rule.code}`"
    class="focus-visible:ring-secondary border-outline hover:border-secondary bg-surface card-elevate gap-sm flex flex-col rounded-[var(--radius-card)] border p-6 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
  >
    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="text-secondary text-mono-sm font-mono font-semibold">{{ rule.code }}</span>
      <span class="flex flex-wrap items-center gap-1.5">
        <SeverityBadge :severity="rule.severity" />
        <span
          class="border-outline text-text-secondary text-mono-sm rounded-full border px-2 py-0.5 font-mono whitespace-nowrap"
        >
          {{ ruleWeightLabel(rule) }}
        </span>
      </span>
    </div>

    <h2 class="text-on-surface font-title text-title-md">{{ rule.title }}</h2>
    <p class="text-text-secondary text-body-sm">{{ rule.summary }}</p>

    <div
      class="border-outline text-text-muted text-mono-sm mt-auto flex flex-wrap items-center justify-between gap-2 border-t pt-3 font-mono"
    >
      <span>{{ rule.section }} {{ ruleSectionLabel(rule.section) }} · {{ scannerList }}</span>
      <span>{{ mappingLabel }}</span>
    </div>
  </NuxtLink>
</template>
