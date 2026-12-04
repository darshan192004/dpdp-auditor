<script setup lang="ts">
import type { FindingSeverity } from '~~/shared/findings';

withDefaults(defineProps<{ tone?: FindingSeverity | 'info' }>(), { tone: 'info' });

const TONE_CLASS: Record<FindingSeverity | 'info', string> = {
  critical:
    'border-[var(--color-risk-critical-border)] bg-[var(--color-risk-critical-bg)] text-[var(--color-risk-critical-text)]',
  high: 'border-[var(--color-risk-high-border)] bg-[var(--color-risk-high-bg)] text-[var(--color-risk-high-text)]',
  medium:
    'border-[var(--color-risk-medium-border)] bg-[var(--color-risk-medium-bg)] text-[var(--color-risk-medium-text)]',
  low: 'border-[var(--color-risk-low-border)] bg-[var(--color-risk-low-bg)] text-[var(--color-risk-low-text)]',
  info: 'border-[var(--color-risk-info-border)] bg-[var(--color-risk-info-bg)] text-[var(--color-risk-info-text)]',
};
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-2 py-0.5 font-mono text-[11px] font-medium tracking-wide uppercase"
    :class="TONE_CLASS[tone]"
  >
    <slot />
  </span>
</template>
