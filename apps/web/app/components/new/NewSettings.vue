<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsCard from '~/components/ds/DsCard.vue';
import DsEmptyState from '~/components/ds/DsEmptyState.vue';

defineProps<{ orgName: string; loading?: boolean; error?: string | null }>();
</script>

<template>
  <div class="min-w-0">
    <DashboardPageHeader
      title="Settings"
      subtitle="Organisation and workspace preferences for this console."
    />
    <p v-if="loading" role="status" class="text-ink-500 mt-6 text-sm">Loading settings…</p>
    <p v-else-if="error" role="alert" class="text-risk-critical-text mt-6 text-sm">
      {{ error }}
    </p>
    <DsEmptyState v-else-if="orgName === ''" title="No organisation" class="mt-6" />
    <DsCard v-else class="mt-6 max-w-xl">
      <p class="text-ink-500 font-mono text-[11px] tracking-wider uppercase">Organisation</p>
      <p class="text-ink-900 mt-2 text-lg font-semibold tracking-tight">{{ orgName }}</p>
      <p class="text-ink-500 mt-2 text-sm">
        Team access and billing are managed in AWS Settings. Repository connections and scans are
        managed from the console.
      </p>
    </DsCard>
  </div>
</template>
