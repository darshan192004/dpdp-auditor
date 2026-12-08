<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsEmptyState from '~/components/ds/DsEmptyState.vue';
import type { ReadinessAttestation } from '~~/shared/readiness';

defineProps<{ rows: ReadinessAttestation[]; canWrite: boolean }>();

/** A human statement's expiry is state, never code evidence. */
function expiryLabel(expiresAt: string | null): string {
  if (expiresAt === null) return 'No expiry recorded';
  return Date.parse(expiresAt) < Date.now() ? `Expired ${expiresAt}` : `Expires ${expiresAt}`;
}
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader
      title="Attestations"
      subtitle="Human statements recorded for this repository."
    >
      <template v-if="canWrite" #actions>
        <button
          type="button"
          class="bg-primary hover:bg-primary-slate focus-visible:ring-secondary text-on-primary inline-flex items-center rounded-[var(--radius-control)] px-4 py-2 text-sm font-medium shadow-[var(--shadow-card)] transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Record attestation
        </button>
      </template>
    </DashboardPageHeader>

    <DsEmptyState
      v-if="rows.length === 0"
      title="No attestations recorded"
      message="Record a human statement when a control cannot be determined from code."
    />

    <div
      v-else
      class="bg-surface border-outline surface-enter surface-enter-delay-1 overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
    >
      <ul class="divide-outline divide-y">
        <li
          v-for="(row, index) in rows"
          :key="row.id"
          class="surface-enter px-5 py-4"
          :style="{ animationDelay: `${Math.min(index, 8) * 70}ms` }"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <p class="text-ink-900 font-mono text-sm font-medium">{{ row.key }}</p>
            <span
              class="border-outline bg-surface-raised text-ink-600 rounded-[var(--radius-pill)] border px-2 py-0.5 font-mono text-[11px] tracking-wide uppercase"
            >
              Attested {{ row.answer ? 'yes' : 'no' }}
            </span>
          </div>
          <p class="text-ink-500 mt-2 font-mono text-[11px]">Recorded {{ row.attestedAt }}</p>
          <p class="text-ink-500 font-mono text-[11px]" data-testid="attestation-expiry">
            {{ expiryLabel(row.expiresAt) }}
          </p>
        </li>
      </ul>
    </div>

    <p class="text-ink-500 mt-4 text-xs">
      Attestations are not code evidence and do not change coverage.
    </p>
  </div>
</template>
