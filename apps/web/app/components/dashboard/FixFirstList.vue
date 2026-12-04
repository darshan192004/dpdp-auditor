<script setup lang="ts">
import { computed } from 'vue';
import type { FindingSeverity, FindingView } from '~~/shared/findings';
import SeverityBadge from '~/components/findings/SeverityBadge.vue';

const props = withDefaults(defineProps<{ findings: FindingView[]; limit?: number }>(), {
  limit: 5,
});
const emit = defineEmits<{ select: [finding: FindingView] }>();

const RANK: Record<FindingSeverity, number> = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
const ranked = computed(() =>
  [...props.findings].sort((a, b) => RANK[a.severity] - RANK[b.severity]).slice(0, props.limit),
);
</script>

<template>
  <section
    aria-labelledby="fix-first-heading"
    class="bg-surface border-ink-200 min-w-0 rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
  >
    <div class="border-ink-200 flex items-center justify-between gap-3 border-b px-5 py-4">
      <h2 id="fix-first-heading" class="text-ink-900 text-lg font-semibold tracking-tight">
        Fix these first
      </h2>
      <span class="text-ink-500 font-mono text-xs">{{ ranked.length }}</span>
    </div>
    <ul v-if="ranked.length > 0" class="divide-ink-200 divide-y">
      <li v-for="finding in ranked" :key="finding.id">
        <button
          type="button"
          class="hover:bg-surface-raised focus-visible:ring-brand-500 flex w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
          @click="emit('select', finding)"
        >
          <span class="flex min-w-0 items-start gap-3">
            <SeverityBadge :severity="finding.severity" class="mt-0.5 shrink-0" />
            <span class="min-w-0">
              <span class="text-ink-900 block truncate text-sm">{{ finding.message }}</span>
              <span class="text-ink-500 mt-1 block font-mono text-[11px]">
                {{ finding.filePath }} · {{ finding.dpdpa?.code ?? 'unmapped' }}
              </span>
            </span>
          </span>
          <span class="text-brand-500 font-mono text-xs" aria-hidden="true">→</span>
        </button>
      </li>
    </ul>
    <p v-else class="text-ink-500 px-5 py-6 text-sm">No open findings to rank.</p>
  </section>
</template>
