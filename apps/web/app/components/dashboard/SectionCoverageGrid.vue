<script setup lang="ts">
type State = 'ready' | 'partial' | 'at_risk';
defineProps<{
  sections: { code: string; title: string; state: State; controls: number }[];
}>();

const TONES: Record<State, string> = {
  ready: 'border-status-compliant-border bg-status-compliant-bg',
  partial: 'border-status-partial-border bg-status-partial-bg',
  at_risk: 'border-status-noncompliant-border bg-status-noncompliant-bg',
};
const BADGES: Record<State, string> = {
  ready: 'text-status-compliant-text',
  partial: 'text-status-partial-text',
  at_risk: 'text-status-noncompliant-text',
};
const LABELS: Record<State, string> = { ready: 'READY', partial: 'PARTIAL', at_risk: 'AT RISK' };
</script>

<template>
  <section
    aria-labelledby="section-coverage-heading"
    class="bg-surface border-ink-200 min-w-0 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] lg:p-6"
  >
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h2 id="section-coverage-heading" class="text-ink-900 text-lg font-semibold tracking-tight">
        DPDP section readiness
      </h2>
      <span class="text-ink-500 font-mono text-xs">{{ sections.length }} sections</span>
    </div>
    <div class="mt-4 grid gap-3 sm:grid-cols-2">
      <article
        v-for="section in sections"
        :key="section.code"
        :class="TONES[section.state]"
        class="rounded-[var(--radius-control)] border px-4 py-3"
      >
        <div class="flex items-center justify-between gap-2">
          <p class="text-ink-600 font-mono text-xs">{{ section.code }}</p>
          <p
            :class="BADGES[section.state]"
            class="font-mono text-[10px] font-medium tracking-wider"
          >
            {{ LABELS[section.state] }}
          </p>
        </div>
        <p class="text-ink-900 mt-1.5 text-sm font-medium">{{ section.title }}</p>
        <p class="text-ink-500 mt-1 text-xs">
          {{ section.controls }} {{ section.controls === 1 ? 'control' : 'controls' }}
        </p>
      </article>
    </div>
    <p v-if="sections.length === 0" class="text-ink-500 mt-4 text-sm">
      No sections are available for this catalog yet.
    </p>
  </section>
</template>
