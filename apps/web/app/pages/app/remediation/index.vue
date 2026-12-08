<script setup lang="ts">
import { computed, ref } from 'vue';

import NewRemediationIndex from '~/components/new/NewRemediationIndex.vue';
import type { ScanListPage } from '~~/shared/scan';

const page = ref(1);
const { data, status, error } = await useFetch<{ data: ScanListPage }>(
  () => `/api/v1/scans?status=completed&page=${page.value}&pageSize=100`,
);

const scans = computed(() => data.value?.data.items ?? []);
const loading = computed(() => status.value === 'pending');
const loadError = computed(() => {
  if (!error.value) return null;
  const failure = error.value as {
    data?: { error?: { message?: string; requestId?: string } };
  };
  const message = failure.data?.error?.message ?? 'Scans could not be loaded.';
  const requestId = failure.data?.error?.requestId;
  return requestId ? `${message} (request ${requestId})` : message;
});
</script>

<template>
  <div>
    <NewRemediationIndex :scans="scans" :loading="loading" :error="loadError" />
    <nav
      v-if="(data?.data.pagination.totalPages ?? 0) > 1"
      aria-label="Remediation pages"
      class="mt-4 flex flex-wrap items-center gap-3"
    >
      <button
        :disabled="page <= 1 || loading"
        class="border-outline bg-surface text-ink-600 hover:border-outline-strong focus-visible:ring-brand-500 rounded-[var(--radius-control)] border px-3 py-1.5 text-sm transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
        @click="page--"
      >
        Previous
      </button>
      <span class="text-ink-500 font-mono text-xs">
        Page {{ page }} of {{ data?.data.pagination.totalPages }}
      </span>
      <button
        :disabled="page >= (data?.data.pagination.totalPages ?? 1) || loading"
        class="border-outline bg-surface text-ink-600 hover:border-outline-strong focus-visible:ring-brand-500 rounded-[var(--radius-control)] border px-3 py-1.5 text-sm transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
        @click="page++"
      >
        Next
      </button>
    </nav>
  </div>
</template>
