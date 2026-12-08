<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';

const route = useRoute();
const scanId = String(route.query.scanId ?? route.params.scanId ?? '');

const EXPORTS = [
  {
    label: 'SARIF 2.1.0',
    description: 'Machine-readable results for code scanning and CI pipelines.',
    href: `/api/v1/scan/${scanId}/export/sarif`,
  },
  {
    label: 'Issue-ready Markdown',
    description: 'A readable summary of control results and remediation steps.',
    href: `/api/v1/scan/${scanId}/export/markdown`,
  },
] as const;
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader
      title="Exports"
      subtitle="Machine-readable and issue-ready views of control results."
    />

    <div class="grid gap-3 sm:grid-cols-2">
      <a
        v-for="(item, index) in EXPORTS"
        :key="item.label"
        :href="item.href"
        class="bg-surface border-outline hover:border-outline-strong focus-visible:ring-brand-500 surface-enter card-elevate rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)] focus-visible:ring-2 focus-visible:outline-none"
        :style="{ animationDelay: `${index * 70}ms` }"
      >
        <span class="flex items-center justify-between gap-3">
          <span class="text-ink-900 text-sm font-medium">{{ item.label }}</span>
          <span class="text-brand-500 font-mono text-xs" aria-hidden="true">↓</span>
        </span>
        <span class="text-ink-500 mt-2 block text-xs leading-5">{{ item.description }}</span>
      </a>
    </div>

    <p class="text-ink-500 mt-4 text-xs">
      Exports contain technical evidence for this scan and are not legal advice.
    </p>
  </div>
</template>
