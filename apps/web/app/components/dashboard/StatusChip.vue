<script setup lang="ts">
import { computed } from 'vue';

import { SCAN_STATUS_LABELS, type ScanStatus } from '~~/shared/scan';

const props = defineProps<{ status: ScanStatus }>();

// Stitch status pills: soft tinted fill, 1px semantic border, sentence case.
// Live states carry a pulsing dot; colour is never the only signal.
const TONES: Record<ScanStatus, string> = {
  queued: 'border-neutral-border bg-neutral-bg text-neutral-text',
  cloning: 'border-low-border bg-low-bg text-low-text',
  scanning: 'border-low-border bg-low-bg text-low-text',
  mapping: 'border-low-border bg-low-bg text-low-text',
  completed: 'border-success-border bg-success-bg text-success-text',
  failed: 'border-critical-border bg-critical-bg text-critical-text',
  cancelled: 'border-neutral-border bg-neutral-bg text-neutral-text',
  expired: 'border-neutral-border bg-neutral-bg text-neutral-text',
};

const LIVE = new Set<ScanStatus>(['cloning', 'scanning', 'mapping']);
const isLive = computed(() => LIVE.has(props.status));
</script>

<template>
  <span
    :data-status="status"
    :class="TONES[status]"
    class="text-label-md inline-flex items-center gap-1 rounded-full border px-2 py-1 whitespace-nowrap"
  >
    <span v-if="isLive" class="pulse-dot h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
    {{ SCAN_STATUS_LABELS[status] }}
  </span>
</template>
