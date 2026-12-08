<script setup lang="ts">
import { computed } from 'vue';

type State = 'ready' | 'partial' | 'at_risk';
const props = defineProps<{
  sections: { code: string; title: string; state: State; controls: number }[];
}>();

const BADGES: Record<State, string> = {
  ready: 'text-success-text',
  partial: 'text-status-partial-text',
  at_risk: 'text-status-noncompliant-text',
};
const BARS: Record<State, string> = {
  ready: 'bg-success',
  partial: 'bg-risk-medium-solid',
  at_risk: 'bg-risk-critical-solid',
};
const LABELS: Record<State, string> = { ready: 'READY', partial: 'PARTIAL', at_risk: 'AT RISK' };

// The bar answers "how much of the rule pack does this section hold?" — a
// catalog fact, not a readiness percentage, so it stays honest without a scan.
const maxControls = computed(() => Math.max(1, ...props.sections.map((s) => s.controls)));
function width(controls: number): string {
  return `${Math.max(6, Math.round((controls / maxControls.value) * 100))}%`;
}
</script>

<template>
  <section
    aria-labelledby="section-coverage-heading"
    class="bg-surface border-outline flex min-w-0 flex-col gap-4 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] lg:p-6"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 id="section-coverage-heading" class="text-on-surface text-title-lg font-title">
          DPDPA section readiness
        </h2>
        <p class="text-text-muted text-body-sm">
          Sorted by lowest score first · Control count per section
        </p>
      </div>
      <span class="text-text-muted text-mono-sm shrink-0 font-mono">
        {{ sections.length }} sections
      </span>
    </div>

    <div v-if="sections.length > 0" class="flex flex-col gap-3">
      <div v-for="(section, index) in sections" :key="section.code" class="flex flex-col gap-1">
        <div class="text-body-sm flex flex-wrap items-center justify-between gap-2">
          <span class="text-on-surface min-w-0 font-medium">
            <span class="text-brand-600 font-mono">{{ section.code }}</span>
            {{ section.title }}
          </span>
          <span class="flex shrink-0 items-center gap-2">
            <span :class="BADGES[section.state]" class="text-mono-sm font-mono tracking-wider">
              {{ LABELS[section.state] }}
            </span>
            <span class="text-text-muted text-mono-sm font-mono tabular-nums">
              {{ section.controls }} {{ section.controls === 1 ? 'control' : 'controls' }}
            </span>
          </span>
        </div>
        <div class="bg-surface-raised h-2 w-full overflow-hidden rounded-full">
          <div
            :class="BARS[section.state]"
            class="bar-grow h-full rounded-full"
            :style="{
              width: width(section.controls),
              animationDelay: `${180 + Math.min(index, 8) * 60}ms`,
            }"
          />
        </div>
      </div>
    </div>
    <p v-else class="text-text-muted text-sm">No sections are available for this catalog yet.</p>
  </section>
</template>
