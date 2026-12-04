<script setup lang="ts">
import { SCAN_STATUS_LABELS, type ScanStatus } from '~~/shared/scan';

defineProps<{ status: ScanStatus }>();

const TONES: Record<ScanStatus, string> = {
  queued: 'border-ink-200 bg-ink-100 text-ink-600',
  cloning: 'border-brand-100 bg-brand-50 text-brand-700',
  scanning: 'border-brand-100 bg-brand-50 text-brand-700',
  mapping: 'border-brand-100 bg-brand-50 text-brand-700',
  completed: 'border-status-compliant-border bg-status-compliant-bg text-status-compliant-text',
  failed: 'border-risk-critical-border bg-risk-critical-bg text-risk-critical-text',
  cancelled: 'border-ink-200 bg-ink-100 text-ink-500',
  expired: 'border-ink-200 bg-ink-100 text-ink-500',
};
</script>

<template>
  <span
    :data-status="status"
    :class="TONES[status]"
    class="inline-flex items-center rounded-[var(--radius-pill)] border px-2 py-1 font-mono text-[11px] font-medium tracking-wide whitespace-nowrap uppercase"
  >
    {{ SCAN_STATUS_LABELS[status] }}
  </span>
</template>
