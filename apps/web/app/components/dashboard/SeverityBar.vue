<script setup lang="ts">
import { computed } from 'vue';

import type { ScanCounts } from '~~/shared/scan';

// A queued scan returns `counts: {}`. Without a guard the aria-label and the
// numbers render the literal word "undefined" on first paint.
const props = defineProps<{ counts?: Partial<ScanCounts> | null }>();

const LEVELS = [
  { key: 'critical', tone: 'bg-risk-critical-solid', text: 'text-risk-critical-text' },
  { key: 'high', tone: 'bg-risk-high-solid', text: 'text-risk-high-text' },
  { key: 'medium', tone: 'bg-risk-medium-solid', text: 'text-risk-medium-text' },
  { key: 'low', tone: 'bg-risk-low-solid', text: 'text-risk-low-text' },
  { key: 'info', tone: 'bg-risk-info-solid', text: 'text-risk-info-text' },
] as const;

const hasCounts = computed(() => Number.isFinite(props.counts?.total));

function value(key: keyof ScanCounts): string {
  const raw = props.counts?.[key];
  return hasCounts.value && Number.isFinite(raw) ? String(raw) : '—';
}

function width(key: keyof ScanCounts): string {
  const total = props.counts?.total;
  if (!hasCounts.value || !total) return '0%';
  return `${(Number(props.counts?.[key] ?? 0) / total) * 100}%`;
}
</script>

<template>
  <div data-testid="severity-bar" class="flex flex-col gap-3">
    <div
      class="bg-surface-raised bar-grow flex h-3 w-full gap-1 overflow-hidden rounded-full"
      role="img"
      :aria-label="
        hasCounts ? `${counts?.total} findings by severity` : 'Findings not available yet'
      "
    >
      <div
        v-for="(level, index) in LEVELS"
        :key="level.key"
        :class="level.tone"
        :style="{ width: width(level.key), animationDelay: `${180 + index * 60}ms` }"
        :title="`${level.key}: ${value(level.key)}`"
      />
    </div>

    <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <div v-for="level in LEVELS" :key="level.key" class="min-w-0">
        <dt :class="level.text" class="text-label-md truncate capitalize">{{ level.key }}</dt>
        <dd class="text-on-surface font-headline text-headline-md tabular-nums">
          {{ value(level.key) }}
        </dd>
      </div>
    </dl>

    <p class="text-text-muted text-mono-sm font-mono">
      {{ hasCounts ? `${counts?.total} total findings` : 'Findings not available yet' }}
    </p>
  </div>
</template>
