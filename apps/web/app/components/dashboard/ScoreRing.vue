<script setup lang="ts">
import { computed, toRef } from 'vue';

import { useCountUp } from '~/composables/useCountUp';
import { formatScore, type CoverageAssessment, type ScanGrade } from '~~/shared/scan';

const props = withDefaults(
  defineProps<{
    score: number | null;
    grade: ScanGrade | null;
    coverage: CoverageAssessment;
    reason?: 'partial_coverage' | 'insufficient_evidence' | null;
    size?: 'sm' | 'lg';
  }>(),
  { reason: null, size: 'lg' },
);

const shownGrade = computed(() => {
  if (props.coverage.state === 'partial') return null;
  return props.grade;
});

const radius = 42;
const circumference = 2 * Math.PI * radius;
const value = computed(() => Math.max(0, Math.min(100, props.score ?? 0)));
const offset = computed(() => circumference * (1 - value.value / 100));
const animated = useCountUp(toRef(props, 'score'));
const shownScore = computed(() => (animated.value === null ? null : animated.value));
</script>

<template>
  <div class="flex items-center gap-4" data-testid="score-ring">
    <div :class="size === 'lg' ? 'h-28 w-28' : 'h-16 w-16'" class="relative flex-shrink-0">
      <svg viewBox="0 0 100 100" class="h-full w-full -rotate-90" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          :r="radius"
          fill="none"
          stroke="var(--color-ink-200)"
          stroke-width="8"
        />
        <circle
          v-if="score !== null"
          class="ring-draw"
          cx="50"
          cy="50"
          :r="radius"
          fill="none"
          stroke="var(--color-brand-500)"
          stroke-width="8"
          stroke-linecap="round"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="offset"
          :style="{
            '--ring-circumference': circumference,
            '--ring-offset': offset,
          }"
        />
      </svg>
      <span
        class="text-ink-900 absolute inset-0 flex items-center justify-center font-mono text-2xl font-semibold tracking-tight tabular-nums"
        aria-hidden="true"
      >
        {{ shownScore === null ? '—' : formatScore(shownScore) }}
      </span>
      <span class="sr-only">
        {{ score === null ? 'No readiness score' : `Readiness score ${formatScore(score)}` }}
      </span>
    </div>
    <div class="min-w-0">
      <p class="text-text-muted font-mono text-[11px] tracking-wider uppercase">Readiness score</p>
      <p v-if="shownGrade" class="text-ink-900 mt-1 text-lg font-semibold tracking-tight">
        grade {{ shownGrade }}
      </p>
      <p v-else-if="reason === 'insufficient_evidence'" class="text-text-secondary mt-1 text-sm">
        Insufficient evidence — no letter
      </p>
      <p v-else-if="reason === 'partial_coverage'" class="text-text-secondary mt-1 text-sm">
        Partial coverage — no letter
      </p>
      <p v-else class="text-text-secondary mt-1 text-sm">grade withheld</p>
      <p class="text-text-muted mt-1 text-xs">{{ coverage.state }} coverage</p>
      <p v-if="coverage.note" class="text-text-muted mt-1 text-xs">{{ coverage.note }}</p>
    </div>
  </div>
</template>
