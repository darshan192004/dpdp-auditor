<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsBadge from '~/components/ds/DsBadge.vue';
import DsCard from '~/components/ds/DsCard.vue';
import DsEmptyState from '~/components/ds/DsEmptyState.vue';

defineProps<{
  services: { name: string; healthy: boolean }[];
  loading?: boolean;
  error?: string | null;
}>();
</script>

<template>
  <div class="min-w-0">
    <DashboardPageHeader
      title="Health"
      subtitle="Scanner services and their reported availability."
    />
    <DsEmptyState
      v-if="!loading && !error && services.length === 0"
      title="No services reported"
      class="mt-6"
    />
    <p v-else-if="loading" role="status" class="text-ink-500 mt-6 text-sm">Checking services…</p>
    <p v-else-if="error" role="alert" class="text-risk-critical-text mt-6 text-sm">{{ error }}</p>
    <DsCard v-else class="mt-6 max-w-2xl">
      <ul class="divide-ink-200 divide-y">
        <li
          v-for="service in services"
          :key="service.name"
          class="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
        >
          <span class="text-ink-800 font-mono text-sm">{{ service.name }}</span>
          <DsBadge :tone="service.healthy ? 'low' : 'high'">
            {{ service.healthy ? 'healthy' : 'unhealthy' }}
          </DsBadge>
        </li>
      </ul>
    </DsCard>
  </div>
</template>
