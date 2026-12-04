<script setup lang="ts">
import DsBadge from './DsBadge.vue';

defineProps<{
  score: number | null;
  grade: string | null;
  coverage: string;
  findingsHref: string;
}>();
</script>

<template>
  <div
    class="bg-surface border-ink-200 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] lg:p-6"
  >
    <p class="text-ink-500 font-mono text-[11px] tracking-[0.08em] uppercase">Readiness score</p>
    <div class="mt-3 flex flex-wrap items-end gap-3">
      <span class="score-value text-ink-900 text-4xl leading-none font-semibold tabular-nums">
        {{ score === null ? '—' : score.toFixed(1) }}
      </span>
      <DsBadge :tone="coverage === 'full' ? 'low' : 'medium'">{{ grade ?? '-' }}</DsBadge>
      <span class="text-ink-500 font-mono text-xs">coverage: {{ coverage }}</span>
    </div>
    <NuxtLink
      :to="findingsHref"
      class="text-brand-600 focus-visible:ring-brand-500 mt-4 inline-block rounded-[var(--radius-control)] font-mono text-xs hover:underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
    >
      How is this score computed?
    </NuxtLink>
  </div>
</template>

<style scoped>
.score-value {
  animation: score-rise var(--motion-slow) var(--ease-out) both;
}

@keyframes score-rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
