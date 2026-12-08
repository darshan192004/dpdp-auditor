<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsEmptyState from '~/components/ds/DsEmptyState.vue';
import DsSkeleton from '~/components/ds/DsSkeleton.vue';

defineProps<{
  scans: { id: string; repository: string; status: string; score: number | null }[];
  loading?: boolean;
}>();
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader title="Scans" subtitle="Every scan, with status and readiness evidence." />
    <DsSkeleton v-if="loading" class="mt-6 h-24" />
    <DsEmptyState v-else-if="scans.length === 0" title="No scans found" class="mt-6" />
    <div
      v-else
      class="bg-surface border-outline mt-6 overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
    >
      <div class="divide-outline divide-y">
        <NuxtLink
          v-for="(scan, index) in scans"
          :key="scan.id"
          :to="`/app/scans/${scan.id}`"
          class="hover:bg-surface-raised focus-visible:ring-brand-500 surface-enter flex items-center justify-between gap-4 px-5 py-3 transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
          :style="{ animationDelay: `${Math.min(index, 8) * 70}ms` }"
        >
          <span class="text-ink-900 truncate text-sm font-medium">{{ scan.repository }}</span>
          <span class="flex shrink-0 items-center gap-3">
            <span
              class="border-outline bg-surface-raised text-ink-600 rounded-[var(--radius-pill)] border px-2 py-0.5 font-mono text-[11px] tracking-wide uppercase"
            >
              {{ scan.status }}
            </span>
            <span class="text-ink-500 font-mono text-xs tabular-nums">
              {{ scan.score === null ? '—' : scan.score.toFixed(1) }}
            </span>
          </span>
        </NuxtLink>
      </div>
    </div>
  </div>
</template>
