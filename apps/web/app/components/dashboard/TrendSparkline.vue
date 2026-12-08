<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ values: number[] }>();

const coords = computed(() => {
  if (props.values.length < 2) return [];
  const min = Math.min(...props.values);
  const max = Math.max(...props.values);
  const span = Math.max(1, max - min);
  return props.values.map((value, index) => ({
    x: (index / (props.values.length - 1)) * 100,
    y: 30 - ((value - min) / span) * 26,
  }));
});

const points = computed(() =>
  coords.value.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '),
);

const area = computed(() => {
  if (coords.value.length === 0) return '';
  return `0,32 ${points.value} 100,32`;
});

const last = computed(() => coords.value.at(-1) ?? null);
</script>

<template>
  <svg
    v-if="points"
    viewBox="0 0 100 32"
    preserveAspectRatio="none"
    class="h-10 w-full overflow-visible"
    role="img"
    aria-label="Score trend"
  >
    <!-- A flat, low-opacity wash grounds the line without a decorative
         gradient; the line draws once and stops. -->
    <polygon
      :points="area"
      fill="var(--color-brand-500)"
      fill-opacity="0.08"
      class="surface-enter"
    />
    <polyline
      :points="points"
      fill="none"
      stroke="var(--color-brand-500)"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      pathLength="100"
      class="line-draw"
      style="--line-length: 100"
    />
    <circle
      v-if="last"
      :cx="last.x"
      :cy="last.y"
      r="2.2"
      fill="var(--color-brand-500)"
      stroke="var(--color-surface)"
      stroke-width="1.2"
      class="surface-enter surface-enter-delay-2"
    />
  </svg>
</template>
