<script setup lang="ts">
import { computed } from 'vue';

import type { ScanCounts } from '~~/shared/scan';

// A queued scan returns `counts: {}`. Without a guard the aria-label and the
// numbers render the literal word "undefined" on first paint.
const props = defineProps<{ counts?: Partial<ScanCounts> | null }>();

const LEVELS = [
  { key: 'critical', tone: 'bg-risk-critical-solid' },
  { key: 'high', tone: 'bg-risk-high-solid' },
  { key: 'medium', tone: 'bg-risk-medium-solid' },
  { key: 'low', tone: 'bg-risk-low-solid' },
  { key: 'info', tone: 'bg-risk-info-solid' },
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
  <div data-testid="severity-bar">
    <div
      class="bg-surface-raised flex h-3 overflow-hidden rounded-[var(--radius-pill)]"
      role="img"
      :aria-label="
        hasCounts ? `${counts?.total} findings by severity` : 'Findings not available yet'
      "
    >
      <div
        v-for="level in LEVELS"
        :key="level.key"
        :class="level.tone"
        :style="{ width: width(level.key) }"
      />
    </div>
    <p class="text-ink-500 mt-3 font-mono text-xs">
      {{ hasCounts ? `${counts?.total} total findings` : 'Findings not available yet' }}
    </p>
    <dl class="mt-4 space-y-2">
      <div v-for="level in LEVELS" :key="level.key" class="flex items-center justify-between gap-3">
        <dt class="flex items-center gap-2">
          <span class="h-2 w-2 rounded-full" :class="level.tone" aria-hidden="true" />
          <span class="text-ink-600 font-mono text-[11px] tracking-wider uppercase">
            {{ level.key }}
          </span>
        </dt>
        <dd class="text-ink-900 font-mono text-sm tabular-nums">{{ value(level.key) }}</dd>
      </div>
    </dl>
  </div>
</template>
