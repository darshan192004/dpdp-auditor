<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';

import { useAppContext } from '~/composables/useAppContext';

import DsErrorState from '~/components/ds/DsErrorState.vue';
import NewOverview from '~/components/new/NewOverview.vue';
import type { AuditLogListResponse } from '~~/shared/audit';
import { ruleSections, type RuleSectionOption, type RulesPage } from '~~/shared/rules';
import type { RepoListView } from '~~/shared/repo';
import type { ScanDetail, ScanSummary, ScanListPage } from '~~/shared/scan';
import type { FindingsPage } from '~~/shared/findings';

// No `app` layout file exists: app.vue already wraps /app/** in NewAppShell
// unless a page opts into 'auth' | 'print' | 'default', so there is no meta to set.

interface CatalogSummary {
  total: number;
  scored: number;
  sections: RuleSectionOption[];
  mappings: number;
}

// useRequestFetch forwards the session cookie during SSR (useFetch uses it
// internally). Plain $fetch inside useAsyncData does not, which silently
// empties the authenticated below-the-fold data on first paint.
const requestFetch = useRequestFetch();

const { user } = useAppContext();

const catalogRequest = await useAsyncData<CatalogSummary>('overview-catalog', async () => {
  const page = await requestFetch<RulesPage>('/api/v1/rules');
  const controls = page.data;
  return {
    total: controls.length,
    scored: controls.filter((rule) => rule.scored).length,
    sections: ruleSections(controls),
    mappings: controls.reduce((sum, rule) => sum + rule.mappings.length, 0),
  };
});

const recentRequest = await useAsyncData<ScanSummary[]>('overview-recent-scans', async () => {
  const page = await requestFetch<{ data: ScanListPage }>(
    '/api/v1/scans?status=completed&pageSize=5',
  );
  return page.data.items;
});

const reposRequest = await useAsyncData<number | null>('overview-repositories', async () => {
  try {
    const page = await requestFetch<{ data: RepoListView }>('/api/v1/repos');
    return page.data.items.length;
  } catch {
    return null;
  }
});

const auditRequest = await useAsyncData<AuditLogListResponse['data'] | null>(
  'overview-recent-activity',
  async () => {
    try {
      const page = await requestFetch<AuditLogListResponse>('/api/v1/audit-logs?page=1&pageSize=4');
      return page.data;
    } catch {
      return null;
    }
  },
);

const latestScan = computed(() => recentRequest.data.value?.[0] ?? null);
const scanId = computed(() => latestScan.value?.id ?? '');
const detailRequest = await useAsyncData<ScanDetail | null>(
  'overview-scan-detail',
  () =>
    scanId.value
      ? requestFetch<{ data: ScanDetail }>(`/api/v1/scan/${scanId.value}`).then((r) => r.data)
      : Promise.resolve(null),
  { watch: [scanId] },
);
const findingsRequest = await useAsyncData<FindingsPage['data']>(
  'overview-findings',
  async (_app, { signal }) => {
    const id = scanId.value;
    const rows: FindingsPage['data'] = [];
    if (!id) return rows;
    let page = 1;
    for (;;) {
      const result = await requestFetch<FindingsPage>(
        `/api/v1/scan/${id}/findings?status=open&pageSize=100&page=${page}`,
        { signal },
      );
      rows.push(...result.data);
      if (page >= result.pagination.totalPages) return rows;
      page++;
    }
  },
  { watch: [scanId] },
);
const healthRequest = await useAsyncData<string>('overview-health', async () => {
  try {
    const health = await requestFetch<{ status: string }>('/api/health');
    return health.status;
  } catch {
    return 'unavailable';
  }
});

// useAsyncData resolves once on the server. Keep the dashboard numbers current
// while the tab is visible so a scan that finishes updates without a reload.
// The rules catalog is static, so only the scan-derived requests are polled.
let refreshTimer: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
  refreshTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    void recentRequest.refresh();
    void detailRequest.refresh();
    void findingsRequest.refresh({ dedupe: 'defer' });
    void healthRequest.refresh();
  }, 5000);
});
onBeforeUnmount(() => {
  if (refreshTimer !== undefined) clearInterval(refreshTimer);
});

// FixFirstList ranks whatever it is given and its empty copy says "No open
// findings to rank", so hand it only the still-open findings.
const openFindings = computed(() =>
  (findingsRequest.data.value ?? []).filter((finding) => finding.status === 'open'),
);

const failed = computed(() =>
  [
    { label: 'Rules catalog', request: catalogRequest },
    { label: 'Recent scans', request: recentRequest },
    { label: 'Scan detail', request: detailRequest },
    { label: 'Findings', request: findingsRequest },
  ].find(({ request }) => request.error.value),
);
const stats = computed(() => [
  { label: 'Scored controls', value: catalogRequest.data.value?.scored ?? 0 },
  { label: 'Sections covered', value: catalogRequest.data.value?.sections.length ?? 0 },
  { label: 'Scanner mappings', value: catalogRequest.data.value?.mappings ?? 0 },
  { label: 'Open findings', value: openFindings.value.length },
]);
const sections = computed(() =>
  (catalogRequest.data.value?.sections ?? []).map((section) => ({
    code: section.section,
    title: section.label,
    state: 'partial' as const,
    controls: section.count,
  })),
);
</script>

<template>
  <DsErrorState
    v-if="failed"
    :message="failed.label + ' could not be loaded.'"
    @retry="failed.request.refresh()"
  />
  <NewOverview
    v-else
    :stats="stats"
    :latest-scan="detailRequest.data.value ?? null"
    :counts="
      detailRequest.data.value?.counts ?? {
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
        info: 0,
        total: 0,
      }
    "
    :sections="sections"
    :findings="openFindings"
    :health="healthRequest.data.value ?? 'unavailable'"
    :user-name="user?.name ?? null"
    :recent-scans="recentRequest.data.value ?? []"
    :recent-activity="auditRequest.data.value ?? []"
    :activity-unavailable="auditRequest.data.value === null"
    :repository-count="reposRequest.data.value ?? null"
    :repos-unavailable="reposRequest.data.value === null"
  />
</template>
