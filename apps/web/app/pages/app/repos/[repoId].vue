<script setup lang="ts">
import { computed, ref } from 'vue';

import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import StatusChip from '~/components/dashboard/StatusChip.vue';
import AppIcon from '~/components/ui/AppIcon.vue';
import ErrorState from '~/components/ui/ErrorState.vue';
import type { RepoDetailView } from '~~/shared/repo';
import { formatScore, formatTimestamp, type ScanListPage, type ScanSummary } from '~~/shared/scan';

const route = useRoute();
const repoId = computed(() => String(route.params.repoId ?? ''));

const repoRequest = await useFetch<{ data: RepoDetailView }>(
  () => `/api/v1/repos/${encodeURIComponent(repoId.value)}`,
);
const repo = computed(() => repoRequest.data.value?.data ?? null);
const loading = computed(() => repoRequest.status.value === 'pending');

const scansRequest = await useFetch<{ data: ScanListPage }>(
  () => `/api/v1/scans?repositoryId=${encodeURIComponent(repoId.value)}&pageSize=10`,
);
const scans = computed(() => scansRequest.data.value?.data.items ?? []);

const loadError = computed(() => {
  const failure = repoRequest.error.value as {
    data?: { error?: { message?: string; requestId?: string } };
  } | null;
  if (!failure) return null;
  return {
    message: failure.data?.error?.message ?? 'This repository could not be loaded.',
    requestId: failure.data?.error?.requestId,
  };
});

const confirming = ref(false);
const pending = ref(false);
const actionError = ref<string | null>(null);
const tab = ref<'overview' | 'history' | 'details'>('overview');

function messageFrom(cause: unknown): string {
  const message = (cause as { data?: { error?: { message?: unknown } } }).data?.error?.message;
  return typeof message === 'string' ? message : 'Something went wrong. Try again.';
}

async function disconnect(): Promise<void> {
  if (pending.value) return;
  pending.value = true;
  actionError.value = null;
  try {
    await $fetch(`/api/v1/repos/${encodeURIComponent(repoId.value)}`, { method: 'DELETE' });
    await navigateTo('/app/repos');
  } catch (cause) {
    actionError.value = messageFrom(cause);
    confirming.value = false;
  } finally {
    pending.value = false;
  }
}

const TREND_LABELS: Record<'up' | 'down' | 'flat', string> = {
  up: 'Improving',
  down: 'Declining',
  flat: 'Stable',
};

const latestScan = computed<ScanSummary | null>(() => scans.value[0] ?? null);
const trendScans = computed(() =>
  scans.value
    .filter((scan) => scan.status === 'completed' && scan.score !== null)
    .slice(0, 5)
    .reverse(),
);
const latestScore = computed(() => latestScan.value?.score ?? repo.value?.stats.lastScore ?? null);
const latestGrade = computed(() => latestScan.value?.grade ?? null);
const openFindings = computed(() => latestScan.value?.counts.total ?? null);
const criticalFindings = computed(() => latestScan.value?.counts.critical ?? null);
const shortId = (id: string) => id.slice(0, 12);
const barHeight = (score: number | null) => `${24 + Math.round(((score ?? 0) / 100) * 96)}px`;
const headerSubtitle = computed(() => {
  if (!repo.value) return 'Repository details and scan history.';
  const parts = [
    `github.com/${repo.value.fullName}`,
    `branch: ${repo.value.defaultBranch}`,
    `connected ${formatTimestamp(repo.value.connectedAt)}`,
  ];
  return parts.join(' · ');
});

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'history', label: 'Scan history' },
  { id: 'details', label: 'Details' },
] as const;
</script>

<template>
  <div class="surface-enter space-y-6">
    <DashboardPageHeader :title="repo?.fullName ?? 'Repository'" :subtitle="headerSubtitle">
      <template v-if="repo" #actions>
        <button
          type="button"
          :disabled="pending"
          class="bg-surface text-on-surface border-outline-strong hover:bg-surface-secondary text-label-lg rounded-[var(--radius-control)] border px-4 py-2 transition-colors disabled:opacity-40"
          @click="confirming = true"
        >
          Disconnect
        </button>
        <NuxtLink
          to="/app/scans?new=1"
          class="bg-primary text-on-primary hover:bg-primary-slate px-lg text-label-lg inline-flex items-center gap-2 rounded-[var(--radius-control)] py-2 transition-colors"
        >
          <AppIcon name="play" :size="18" />
          Scan repository
        </NuxtLink>
      </template>
    </DashboardPageHeader>

    <p
      v-if="actionError"
      role="alert"
      class="bg-critical-bg text-critical-text text-body-sm rounded-[var(--radius-control)] px-3 py-2"
    >
      {{ actionError }}
    </p>

    <div
      v-if="confirming"
      role="alertdialog"
      aria-labelledby="disconnect-heading"
      class="border-critical-border bg-critical-bg rounded-[var(--radius-card)] border px-4 py-4"
    >
      <h2 id="disconnect-heading" class="text-on-surface text-title-md font-title">
        Disconnect {{ repo?.fullName }}?
      </h2>
      <p class="text-text-secondary text-body-sm mt-1">
        Future scans stop immediately and existing results are removed when the retention window
        ends. This cannot be undone from the UI.
      </p>
      <div class="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          :disabled="pending"
          class="bg-critical text-on-critical focus-visible:ring-critical text-label-md inline-flex items-center rounded-[var(--radius-control)] px-3 py-1.5 font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          @click="disconnect"
        >
          {{ pending ? 'Disconnecting…' : 'Disconnect repository' }}
        </button>
        <button
          type="button"
          :disabled="pending"
          class="text-text-secondary hover:text-on-surface focus-visible:ring-secondary text-label-md rounded-[var(--radius-control)] px-3 py-1.5 font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-40"
          @click="confirming = false"
        >
          Keep connected
        </button>
      </div>
    </div>

    <ErrorState
      v-if="loadError"
      :message="loadError.message"
      :request-id="loadError.requestId ?? null"
      @retry="repoRequest.refresh"
    />

    <p v-else-if="loading && repo === null" role="status" class="text-text-muted text-body-md">
      Loading repository…
    </p>

    <template v-else-if="repo">
      <!-- Metric row -->
      <section class="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <article
          class="bg-surface border-outline card-elevate rounded-[var(--radius-card)] border p-4"
        >
          <div class="text-label-md text-text-muted">Latest readiness score</div>
          <div class="mt-1 flex flex-wrap items-baseline gap-2">
            <span class="text-on-surface font-score text-score-lg tabular-nums">
              {{ latestScore === null ? '—' : formatScore(latestScore) }}
            </span>
            <span
              v-if="latestGrade"
              class="bg-teal-light text-on-teal-light text-mono-sm rounded-full px-2 py-0.5 font-mono"
            >
              grade {{ latestGrade }}
            </span>
          </div>
        </article>
        <article
          class="bg-surface border-outline card-elevate rounded-[var(--radius-card)] border p-4"
        >
          <div class="text-label-md text-text-muted">Total scans</div>
          <div class="text-on-surface font-score text-score-lg mt-1 tabular-nums">
            {{ repo.stats.totalScans }}
          </div>
        </article>
        <article
          class="bg-surface border-outline card-elevate rounded-[var(--radius-card)] border p-4"
        >
          <div class="text-label-md text-text-muted">Open findings</div>
          <div class="text-on-surface font-score text-score-lg mt-1 tabular-nums">
            {{ openFindings ?? '—' }}
          </div>
        </article>
        <article
          class="bg-surface border-outline card-elevate rounded-[var(--radius-card)] border p-4"
        >
          <div class="text-label-md text-text-muted">Critical findings</div>
          <div class="text-critical-text font-score text-score-lg mt-1 tabular-nums">
            {{ criticalFindings ?? '—' }}
          </div>
        </article>
      </section>

      <!-- Tabs -->
      <div class="border-outline flex flex-wrap items-center gap-6 border-b" role="tablist">
        <button
          v-for="item in TABS"
          :key="item.id"
          type="button"
          role="tab"
          :data-repo-tab="item.id"
          :aria-selected="tab === item.id"
          :class="
            tab === item.id
              ? 'border-secondary text-on-surface'
              : 'text-text-muted hover:text-on-surface border-transparent'
          "
          class="text-label-lg -mb-px border-b-2 pb-3 transition-colors"
          @click="tab = item.id"
        >
          {{ item.label }}
        </button>
      </div>

      <section
        v-if="tab === 'overview'"
        role="tabpanel"
        class="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        <div
          class="bg-surface border-outline surface-enter surface-enter-delay-1 flex flex-col gap-3 rounded-[var(--radius-card)] border p-6 lg:col-span-5"
        >
          <h2 class="text-on-surface font-title text-title-lg">Readiness score trend</h2>
          <p class="text-text-muted text-body-sm">
            Score progression across the last {{ trendScans.length || 0 }} completed scans on
            <code class="font-mono">{{ repo.defaultBranch }}</code>.
          </p>
          <div
            v-if="trendScans.length > 0"
            class="border-outline flex h-44 items-end justify-between gap-3 border-b pt-4"
          >
            <div
              v-for="(scan, index) in trendScans"
              :key="scan.id"
              class="flex flex-1 flex-col items-center gap-1"
            >
              <span class="text-text-secondary text-mono-sm font-mono tabular-nums">
                {{ scan.score === null ? '—' : formatScore(scan.score) }}
              </span>
              <div
                class="bar-up w-full rounded-t"
                :class="index === trendScans.length - 1 ? 'bg-secondary' : 'bg-surface-secondary'"
                :style="{ height: barHeight(scan.score), animationDelay: `${index * 90}ms` }"
              />
              <span class="text-text-muted text-mono-sm font-mono">
                {{ scan.completedAt ? scan.completedAt.slice(0, 10) : scan.createdAt.slice(0, 10) }}
              </span>
            </div>
          </div>
          <p v-else class="text-text-muted text-body-sm">No completed scans yet.</p>
        </div>

        <div
          class="bg-surface border-outline surface-enter surface-enter-delay-1 overflow-hidden rounded-[var(--radius-card)] border lg:col-span-7"
        >
          <div class="border-outline flex items-center justify-between border-b px-5 py-4">
            <h2 class="text-on-surface font-title text-title-lg">Recent scan history</h2>
            <NuxtLink to="/app/scans" class="text-secondary text-label-md hover:underline">
              All scans
            </NuxtLink>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full border-collapse text-left">
              <thead class="bg-surface-secondary border-outline border-b">
                <tr>
                  <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                    Scan
                  </th>
                  <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                    Status
                  </th>
                  <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                    Score
                  </th>
                  <th
                    scope="col"
                    class="text-label-md text-text-secondary px-lg py-md text-right font-medium"
                  >
                    When
                  </th>
                </tr>
              </thead>
              <tbody class="divide-outline divide-y">
                <tr
                  v-for="scan in scans.slice(0, 4)"
                  :key="scan.id"
                  class="hover:bg-canvas transition-colors"
                >
                  <td class="px-lg py-md">
                    <NuxtLink
                      :to="`/app/scans/${scan.id}`"
                      class="text-secondary text-mono-sm font-mono hover:underline"
                    >
                      {{ shortId(scan.id) }}
                    </NuxtLink>
                  </td>
                  <td class="px-lg py-md"><StatusChip :status="scan.status" /></td>
                  <td
                    class="text-on-surface px-lg py-md text-mono-sm font-mono font-semibold tabular-nums"
                  >
                    {{ scan.score === null ? '—' : formatScore(scan.score) }}
                    <span v-if="scan.grade" class="text-text-secondary font-normal"
                      >({{ scan.grade }})</span
                    >
                  </td>
                  <td class="text-text-muted px-lg py-md text-body-sm text-right tabular-nums">
                    {{ formatTimestamp(scan.createdAt) }}
                  </td>
                </tr>
                <tr v-if="scans.length === 0">
                  <td colspan="4" class="text-text-muted px-lg text-body-sm py-6">
                    No scans have run for this repository yet.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section
        v-else-if="tab === 'history'"
        role="tabpanel"
        class="bg-surface border-outline overflow-hidden rounded-[var(--radius-card)] border"
      >
        <div class="border-outline border-b px-5 py-4">
          <h2 class="text-on-surface font-title text-title-lg">Scan history</h2>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full border-collapse text-left">
            <thead class="bg-surface-secondary border-outline border-b">
              <tr>
                <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                  Scan
                </th>
                <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                  Status
                </th>
                <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                  Score
                </th>
                <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                  Findings
                </th>
                <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                  Started
                </th>
                <th
                  scope="col"
                  class="text-label-md text-text-secondary px-lg py-md text-right font-medium"
                >
                  Report
                </th>
              </tr>
            </thead>
            <tbody class="divide-outline divide-y">
              <tr v-for="scan in scans" :key="scan.id" class="hover:bg-canvas transition-colors">
                <td class="px-lg py-md">
                  <NuxtLink
                    :to="`/app/scans/${scan.id}`"
                    class="text-secondary text-mono-sm font-mono hover:underline"
                  >
                    {{ shortId(scan.id) }}
                  </NuxtLink>
                </td>
                <td class="px-lg py-md"><StatusChip :status="scan.status" /></td>
                <td
                  class="text-on-surface px-lg py-md text-mono-sm font-mono font-semibold tabular-nums"
                >
                  {{ scan.score === null ? '—' : formatScore(scan.score) }}
                </td>
                <td class="text-text-secondary px-lg py-md text-mono-sm font-mono tabular-nums">
                  {{ scan.counts.total ?? '—' }}
                </td>
                <td class="text-text-muted px-lg py-md text-body-sm tabular-nums">
                  {{ formatTimestamp(scan.createdAt) }}
                </td>
                <td class="px-lg py-md text-right">
                  <NuxtLink
                    :to="`/app/scans/${scan.id}`"
                    class="text-secondary text-label-md hover:underline"
                  >
                    View report
                  </NuxtLink>
                </td>
              </tr>
              <tr v-if="scans.length === 0">
                <td colspan="6" class="text-text-muted px-lg text-body-sm py-6">
                  No scans have run for this repository yet.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        v-else
        role="tabpanel"
        class="bg-surface border-outline surface-enter overflow-hidden rounded-[var(--radius-card)] border"
      >
        <div class="border-outline border-b px-5 py-4">
          <h2 class="text-on-surface font-title text-title-lg">Repository details</h2>
        </div>
        <dl class="divide-outline grid grid-cols-1 divide-y sm:grid-cols-2 lg:grid-cols-3">
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">
              Default branch
            </dt>
            <dd class="text-on-surface text-mono-sm mt-1 font-mono">{{ repo.defaultBranch }}</dd>
          </div>
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">
              Visibility
            </dt>
            <dd class="text-on-surface text-body-sm mt-1 capitalize">{{ repo.visibility }}</dd>
          </div>
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">
              Language
            </dt>
            <dd class="text-on-surface text-body-sm mt-1">{{ repo.language ?? 'Unknown' }}</dd>
          </div>
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">
              Repository size
            </dt>
            <dd class="text-on-surface text-body-sm mt-1 tabular-nums">
              {{ repo.sizeKb === null ? 'Unknown' : `${repo.sizeKb.toLocaleString()} KB` }}
            </dd>
          </div>
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">
              Connected
            </dt>
            <dd class="text-on-surface text-body-sm mt-1 tabular-nums">
              {{ formatTimestamp(repo.connectedAt) }}
            </dd>
          </div>
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">
              Last scanned
            </dt>
            <dd class="text-on-surface text-body-sm mt-1 tabular-nums">
              {{ formatTimestamp(repo.lastScannedAt) }}
            </dd>
          </div>
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">Average</dt>
            <dd class="text-on-surface text-body-sm mt-1 tabular-nums">
              {{ repo.stats.averageScore === null ? '—' : repo.stats.averageScore.toFixed(1) }}
            </dd>
          </div>
          <div class="px-5 py-3">
            <dt class="text-text-muted text-mono-sm font-mono tracking-wider uppercase">Trend</dt>
            <dd class="text-on-surface text-body-sm mt-1">
              {{ repo.stats.trend === null ? 'No data' : TREND_LABELS[repo.stats.trend] }}
            </dd>
          </div>
        </dl>
        <p
          v-if="repo.isArchived"
          class="text-text-secondary bg-surface-raised text-body-sm mx-5 mb-4 rounded-[var(--radius-card)] px-4 py-3"
        >
          This repository is archived on GitHub. New scans may fail until it is unarchived.
        </p>
      </section>
    </template>
  </div>
</template>
