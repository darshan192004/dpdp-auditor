<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsCard from '~/components/ds/DsCard.vue';
import DownloadButton from '~/components/report/DownloadButton.vue';

defineProps<{ scanId: string; canExport?: boolean }>();
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader
      title="Report"
      subtitle="Export the technical evidence for this scan. Not legal advice."
    />
    <DsCard class="surface-enter surface-enter-delay-1 mt-6 max-w-xl">
      <p class="text-ink-500 font-mono text-[11px] tracking-wider uppercase">Scan</p>
      <p class="text-ink-900 mt-2 font-mono text-sm">{{ scanId }}</p>
      <p class="text-ink-500 mt-3 text-sm">
        The PDF contains the scan evidence, coverage notes and remediation guidance. It does not
        certify compliance.
      </p>
      <DownloadButton class="mt-5" :scan-id="scanId" :can-export="canExport ?? true" />
    </DsCard>
  </div>
</template>
