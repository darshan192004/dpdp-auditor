<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import {
  formatDuration,
  isTerminalStatus,
  scanElapsedMs,
  scannerFailureNote,
  scannerProgress,
  scanStages,
  SCAN_STATUS_LABELS,
  type ScanCoverage,
  type ScannerStatus,
  type ScanStatus,
  type ScanTimestamps,
} from '~~/shared/scan';
import AppIcon from '../ui/AppIcon.vue';

/**
 * Stage-based progress, never a fake percentage (docs/design.md §5.6).
 *
 * Elapsed time ticks locally so the view stays honest between polls; the BFF
 * response remains the only source of scanner status.
 */
const props = withDefaults(
  defineProps<{
    scanId: string;
    status: ScanStatus;
    coverage: ScanCoverage;
    timestamps: ScanTimestamps;
    canCancel?: boolean;
    cancelling?: boolean;
    nowMs?: number | null;
  }>(),
  { canCancel: false, cancelling: false, nowMs: null },
);

const emit = defineEmits<{ cancel: [] }>();

const confirming = ref(false);
const clock = ref(Date.now());
let timer: ReturnType<typeof setInterval> | undefined;

const stages = computed(() =>
  scanStages(props.status, { started: props.timestamps.startedAt !== null }),
);
const scanners = computed(() => scannerProgress(props.coverage));
const failureNote = computed(() => scannerFailureNote(props.coverage));
const elapsed = computed(() =>
  formatDuration(scanElapsedMs(props.timestamps, props.nowMs ?? clock.value)),
);
const terminal = computed(() => isTerminalStatus(props.status));
const showCancel = computed(() => props.canCancel && !terminal.value);
const announcement = computed(() => SCAN_STATUS_LABELS[props.status]);

const STAGE_DOT: Record<string, string> = {
  done: 'bg-success text-on-secondary',
  current: 'border-2 border-secondary text-secondary bg-surface',
  pending: 'border border-outline-strong bg-surface text-text-muted',
  failed: 'bg-critical-solid text-on-critical',
};

const SCANNER_TONE: Record<ScannerStatus, string> = {
  pending: 'border-neutral-border bg-neutral-bg text-neutral-text',
  running: 'border-low-border bg-low-bg text-low-text',
  completed: 'border-success-border bg-success-bg text-success-text',
  failed: 'border-critical-border bg-critical-bg text-critical-text',
  timed_out: 'border-high-border bg-high-bg text-high-text',
  skipped: 'border-neutral-border bg-neutral-bg text-neutral-text',
};

watch(terminal, (finished) => {
  if (finished) confirming.value = false;
});

onMounted(() => {
  if (props.nowMs !== null) return;
  timer = setInterval(() => {
    clock.value = Date.now();
  }, 1_000);
});

onBeforeUnmount(() => {
  if (timer !== undefined) clearInterval(timer);
});
</script>

<template>
  <section
    aria-labelledby="progress-heading"
    class="surface-enter bg-surface border-outline rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)]"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2
          id="progress-heading"
          class="text-text-muted text-mono-sm font-mono tracking-widest uppercase"
        >
          Scan progress
        </h2>
        <p class="text-on-surface font-headline text-headline-sm mt-1">
          {{ SCAN_STATUS_LABELS[status] }}
        </p>
      </div>
      <p class="text-text-secondary text-body-sm flex items-baseline gap-1">
        Elapsed
        <span data-allow-mismatch="text" class="text-on-surface font-mono tabular-nums">{{
          elapsed
        }}</span>
        <span
          v-if="!terminal"
          class="scan-spinner border-secondary inline-block h-3 w-3 rounded-full border-2 border-t-transparent"
          style="animation: scan-spin 900ms linear infinite"
          aria-hidden="true"
        />
      </p>
    </div>

    <p aria-live="polite" class="sr-only">{{ announcement }}</p>

    <div
      v-if="!terminal"
      class="bg-surface-secondary relative mt-4 h-1 overflow-hidden rounded-full"
      aria-hidden="true"
    >
      <span class="scan-sweep bg-secondary absolute inset-y-0 left-0 w-1/3 rounded-full" />
    </div>

    <ol aria-label="Scan stages" class="mt-4 flex flex-col gap-2">
      <li
        v-for="stage in stages"
        :key="stage.stage"
        :aria-current="stage.state === 'current' ? 'step' : undefined"
        class="flex items-center gap-3 rounded-[var(--radius-card)] border px-4 py-3"
        :class="
          stage.state === 'current'
            ? 'border-secondary bg-surface border-2'
            : 'border-outline bg-canvas'
        "
      >
        <span
          class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
          :class="[
            STAGE_DOT[stage.state],
            { 'scan-stage-active pulse-dot': stage.state === 'current' },
          ]"
          aria-hidden="true"
        >
          <AppIcon v-if="stage.state === 'done'" name="check" :size="12" />
          <AppIcon v-else-if="stage.state === 'failed'" name="x" :size="12" />
        </span>
        <span
          class="text-body-sm font-medium"
          :class="stage.state === 'pending' ? 'text-text-muted' : 'text-on-surface'"
          >{{ stage.label }}</span
        >
      </li>
    </ol>

    <div v-if="failureNote" role="status" class="mt-4">
      <p
        class="border-status-partial-border bg-status-partial-bg text-status-partial-text text-body-sm flex items-start gap-2 rounded-[var(--radius-card)] border px-3 py-2"
      >
        <AppIcon name="alert-triangle" :size="14" class="mt-0.5" />
        {{ failureNote }}
      </p>
    </div>

    <ul aria-label="Scanners" class="mt-4 flex flex-wrap gap-2">
      <li
        v-for="row in scanners"
        :key="row.scanner"
        class="text-body-sm inline-flex items-center gap-2 rounded-[var(--radius-pill)] border px-3 py-1"
        :class="SCANNER_TONE[row.status]"
      >
        <span class="font-medium">{{ row.label }}</span>
        <span class="text-mono-sm font-mono">{{ row.statusLabel }}</span>
      </li>
    </ul>

    <div v-if="showCancel" class="border-outline mt-4 border-t pt-4">
      <button
        v-if="!confirming"
        type="button"
        class="border-critical-border bg-critical-bg text-critical-text focus-visible:ring-critical-solid text-body-sm rounded-[var(--radius-control)] border px-3 py-1.5 font-medium hover:opacity-90 focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        @click="confirming = true"
      >
        Cancel scan
      </button>
      <div v-else class="flex flex-wrap items-center gap-2">
        <p class="text-on-surface text-body-sm">Cancel this scan?</p>
        <button
          type="button"
          :disabled="cancelling"
          class="bg-critical-solid text-on-critical focus-visible:ring-critical-solid text-body-sm inline-flex items-center rounded-[var(--radius-control)] px-3 py-1.5 font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          @click="emit('cancel')"
        >
          {{ cancelling ? 'Cancelling…' : 'Confirm cancel' }}
        </button>
        <button
          type="button"
          :disabled="cancelling"
          class="text-text-secondary hover:text-on-surface focus-visible:ring-secondary text-body-sm rounded-[var(--radius-control)] px-3 py-1.5 font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-40"
          @click="confirming = false"
        >
          Keep scan
        </button>
      </div>
    </div>
  </section>
</template>
