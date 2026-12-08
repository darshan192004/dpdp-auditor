<script setup lang="ts">
import { computed } from 'vue';

import RuleDetectorExplainer from '~/components/rules/RuleDetectorExplainer.vue';
import RuleMappingTable from '~/components/rules/RuleMappingTable.vue';
import ErrorState from '~/components/ui/ErrorState.vue';
import ConfidenceBadge from '~/components/findings/ConfidenceBadge.vue';
import SeverityBadge from '~/components/findings/SeverityBadge.vue';
import type { DetectorExplanation } from '~~/shared/detectors';
import { ruleSectionLabel, ruleWeightLabel, SCANNER_LABELS, type RuleView } from '~~/shared/rules';

const route = useRoute();
const code = computed(() => String(route.params.code));

const { data, status, error, refresh } = await useFetch<{ data: RuleView }>(
  () => `/api/v1/rules/${encodeURIComponent(code.value)}`,
);
const { data: detectorData } = await useFetch<{ data: { detectors: DetectorExplanation[] } }>(
  '/api/v1/rules/detectors',
);

const detectors = computed(() => detectorData.value?.data?.detectors ?? []);
const rule = computed<RuleView | null>(() => data.value?.data ?? null);
const loading = computed(() => status.value === 'pending');
const isMissing = computed(
  () => error.value !== null && (error.value as { statusCode?: number }).statusCode === 404,
);

const loadError = computed(() => {
  if (!error.value) return null;
  const failure = error.value as {
    statusMessage?: string;
    statusCode?: number;
    data?: { error?: { message?: string; requestId?: string } };
  };
  return {
    message: failure.data?.error?.message ?? 'The control could not be loaded.',
    requestId: failure.data?.error?.requestId,
  };
});

// One representative scanner rule feeds the mapping-flow diagram; the full
// list stays in the table below so nothing is implied that is not mapped.
const primaryMapping = computed(() => rule.value?.mappings[0] ?? null);
const flowScanner = computed(() =>
  primaryMapping.value
    ? `${SCANNER_LABELS[primaryMapping.value.scanner]} (${primaryMapping.value.ruleId})`
    : 'No scanner rule',
);
</script>

<template>
  <div class="surface-enter mx-auto flex max-w-5xl min-w-0 flex-col gap-6">
    <div v-if="loading" class="text-text-muted text-body-md">Loading control…</div>

    <ErrorState
      v-else-if="loadError"
      :message="isMissing ? 'This control is not in the catalog.' : loadError.message"
      :request-id="loadError.requestId ?? null"
      @retry="refresh"
    />

    <template v-else-if="rule">
      <header class="flex flex-col gap-2">
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-secondary text-mono-md font-mono font-semibold">{{ rule.code }}</span>
          <SeverityBadge :severity="rule.severity" />
          <span
            class="bg-teal-light text-on-teal-light text-mono-sm rounded-full px-2 py-1 font-mono"
          >
            {{ ruleWeightLabel(rule) }} · {{ rule.evidenceStrength }} evidence
          </span>
        </div>
        <h1 class="text-on-surface font-headline text-headline-lg">{{ rule.title }}</h1>
        <p class="text-text-secondary text-body-md">
          {{ rule.section }} {{ ruleSectionLabel(rule.section) }} · {{ rule.legalReference }}
        </p>
      </header>

      <section
        aria-label="Control mapping flow"
        class="bg-surface-dark text-on-surface-dark border-primary-slate surface-enter surface-enter-delay-1 rounded-[var(--radius-dialog)] border p-5"
      >
        <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span class="text-teal-light text-mono-sm font-mono">CONTROL MAPPING FLOW</span>
          <span class="text-neutral-border text-mono-sm font-mono">{{ rule.code }}</span>
        </div>
        <svg
          viewBox="0 0 600 56"
          class="h-auto w-full"
          role="img"
          aria-label="Scanner rule to DPDPA clause mapping diagram"
        >
          <rect
            x="4"
            y="10"
            width="170"
            height="36"
            rx="6"
            fill="var(--color-surface-dark)"
            stroke="var(--color-primary-slate)"
            stroke-width="1.2"
          />
          <text
            x="89"
            y="32"
            text-anchor="middle"
            fill="var(--color-on-surface-dark)"
            font-family="Geist Mono, monospace"
            font-size="10"
          >
            {{ flowScanner }}
          </text>
          <line
            x1="176"
            y1="28"
            x2="220"
            y2="28"
            stroke="var(--color-secondary)"
            stroke-width="2"
            class="svg-flow"
          />
          <rect
            x="222"
            y="10"
            width="156"
            height="36"
            rx="6"
            fill="var(--color-surface-dark)"
            stroke="var(--color-secondary)"
            stroke-width="1.4"
          />
          <text
            x="300"
            y="32"
            text-anchor="middle"
            fill="var(--color-brand-700)"
            font-family="Geist Mono, monospace"
            font-size="10"
          >
            {{ rule.code }}
          </text>
          <line
            x1="380"
            y1="28"
            x2="424"
            y2="28"
            stroke="var(--color-secondary)"
            stroke-width="2"
            class="svg-flow"
          />
          <rect
            x="426"
            y="10"
            width="170"
            height="36"
            rx="6"
            fill="var(--color-surface-dark)"
            stroke="var(--color-primary-slate)"
            stroke-width="1.2"
          />
          <text
            x="511"
            y="32"
            text-anchor="middle"
            fill="var(--color-on-surface-dark)"
            font-family="Geist Mono, monospace"
            font-size="10"
          >
            DPDPA {{ rule.section }} {{ ruleSectionLabel(rule.section) }}
          </text>
        </svg>
      </section>

      <section class="grid grid-cols-1 gap-6 md:grid-cols-2">
        <article
          class="bg-surface border-outline hover:border-secondary surface-enter surface-enter-delay-1 flex flex-col gap-2 rounded-[var(--radius-card)] border p-6 transition-colors"
        >
          <h2 class="text-on-surface font-title text-title-md">
            Regulatory obligation ({{ rule.section }})
          </h2>
          <p class="text-text-secondary text-body-sm">{{ rule.obligation }}</p>
        </article>
        <article
          class="bg-surface border-outline hover:border-secondary surface-enter surface-enter-delay-1 flex flex-col gap-2 rounded-[var(--radius-card)] border p-6 transition-colors"
        >
          <h2 class="text-on-surface font-title text-title-md">Technical interpretation</h2>
          <p class="text-text-secondary text-body-sm">{{ rule.summary }}</p>
        </article>
      </section>

      <section aria-labelledby="mappings-heading" class="surface-enter surface-enter-delay-2">
        <div
          class="border-outline flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-4"
        >
          <h2 id="mappings-heading" class="text-on-surface font-title text-title-lg">
            Mapped scanner rules
          </h2>
          <p class="text-text-muted text-mono-sm font-mono tabular-nums">
            {{ rule.mappings.length }} {{ rule.mappings.length === 1 ? 'mapping' : 'mappings' }}
          </p>
        </div>
        <RuleMappingTable :mappings="rule.mappings" />
      </section>

      <section
        aria-labelledby="remediation-heading"
        class="bg-surface border-outline surface-enter surface-enter-delay-2 rounded-[var(--radius-card)] border p-6"
      >
        <h2 id="remediation-heading" class="text-on-surface font-title text-title-lg">
          How to fix it
        </h2>
        <p class="text-text-secondary text-body-sm mt-2">{{ rule.remediation }}</p>
      </section>

      <section
        aria-label="Control metadata"
        class="bg-surface border-outline text-body-sm flex flex-wrap items-center gap-x-6 gap-y-3 rounded-[var(--radius-card)] border p-5"
      >
        <span class="text-text-muted">
          Legal reference
          <span class="text-on-surface ml-1">{{ rule.legalReference }}</span>
        </span>
        <span class="text-text-muted">
          Evidence
          <ConfidenceBadge :confidence="rule.evidenceStrength" class="ml-1 align-middle" />
        </span>
        <span v-if="rule.tags.length > 0" class="flex flex-wrap items-center gap-1.5">
          <span
            v-for="tag in rule.tags"
            :key="tag"
            class="border-outline text-text-secondary rounded-full border px-2 py-0.5 text-xs"
          >
            {{ tag }}
          </span>
        </span>
        <span v-if="!rule.scored" class="text-text-muted">
          Listed for completeness; this control does not move the score.
        </span>
      </section>

      <RuleDetectorExplainer :detectors="detectors" />
    </template>
  </div>
</template>
