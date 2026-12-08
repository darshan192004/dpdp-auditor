<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import type { AuditLogEntry } from '~~/shared/audit';
import {
  coverageFor,
  formatScore,
  formatTimestamp,
  type ScanCounts,
  type ScanDetail,
  type ScanCoverage,
} from '~~/shared/scan';
import type { FindingView } from '~~/shared/findings';
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import FixFirstList from '~/components/dashboard/FixFirstList.vue';
import SectionCoverageGrid from '~/components/dashboard/SectionCoverageGrid.vue';
import SeverityBar from '~/components/dashboard/SeverityBar.vue';
import ScanTable from '~/components/dashboard/ScanTable.vue';

const props = defineProps<{
  stats: { label: string; value: string | number }[];
  latestScan:
    | (Pick<ScanDetail, 'id' | 'status' | 'score' | 'grade' | 'coverage' | 'repository'> &
        Partial<ScanDetail>)
    | null;
  counts: ScanCounts;
  sections: {
    code: string;
    title: string;
    state: 'ready' | 'partial' | 'at_risk';
    controls: number;
  }[];
  findings: FindingView[];
  health: string;
  userName?: string | null;
  recentScans?: import('~~/shared/scan').ScanSummary[];
  recentActivity?: AuditLogEntry[];
  activityUnavailable?: boolean;
  repositoryCount?: number | null;
  reposUnavailable?: boolean;
}>();

const coverage = computed(() => coverageFor((props.latestScan?.coverage ?? {}) as ScanCoverage));
const score = computed(() => props.latestScan?.score ?? null);
const scoreText = computed(() => (score.value === null ? '—' : formatScore(score.value)));
const grade = computed(() =>
  coverage.value.state === 'partial' ? null : (props.latestScan?.grade ?? null),
);

// Stitch ring: 64px viewBox, r=26, stroke 6 — the dashboard card reads as a
// compact gauge next to the number rather than the large scan-detail ring.
const RADIUS = 26;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const ringOffset = computed(
  () => CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, score.value ?? 0)) / 100),
);

const openFindings = computed(() => props.findings.filter((finding) => finding.status === 'open'));
const criticalOpen = computed(() => props.counts?.critical ?? 0);
const repositories = computed(() =>
  typeof props.repositoryCount === 'number' ? props.repositoryCount : null,
);
const healthLabel = computed(() =>
  props.health === 'ok' || props.health === 'healthy' ? 'ok' : props.health,
);
// A time-of-day greeting would differ between the SSR pass (UTC) and the
// browser, so the dashboard greets the signed-in person without asserting a
// clock. The name is optional: tests mount the component without one.
const greeting = computed(() => {
  const first = props.userName?.trim().split(/\s+/)[0];
  return first ? `Welcome back, ${first}` : 'Overview';
});

const ACTIVITY_VERBS: Record<string, string> = {
  'attestation.upserted': 'updated an attestation on',
  'finding.triaged': 'triaged finding',
  'report.downloaded': 'downloaded report',
  'audit.exported': 'exported the audit log for',
  'scan.rescored': 'rescored scan',
  'repo.connected': 'connected repository',
  'member.invited': 'invited a team member',
  'api_key.created': 'created an API key',
  'auth.login': 'signed in',
  'org.created': 'created the organisation',
};

const mountedAt = ref<number | null>(null);
onMounted(() => {
  mountedAt.value = Date.now();
});

// SSR and the first client render share the deterministic UTC stamp, then the
// tab switches to a Stitch-style relative time once it knows its own clock.
function relativeTime(iso: string): string {
  if (mountedAt.value === null) return formatTimestamp(iso);
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '—';
  const minutes = Math.floor((mountedAt.value - then) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return formatTimestamp(iso);
}

function activityVerb(action: string): string {
  return ACTIVITY_VERBS[action] ?? action.replace(/[._]/g, ' ');
}

function activityTarget(event: AuditLogEntry): string {
  return event.resource.id ? `${event.resource.type}:${event.resource.id}` : event.resource.type;
}

const recentActivityItems = computed(() => (props.recentActivity ?? []).slice(0, 4));
const latestScanRelative = computed(() => {
  const scan = props.recentScans?.[0];
  const at = scan?.completedAt ?? scan?.createdAt;
  return at ? relativeTime(at) : null;
});
</script>

<template>
  <div class="flex min-w-0 flex-col gap-6">
    <DashboardPageHeader
      :title="greeting"
      subtitle="Readiness drawn from real repository evidence, with coverage stated."
      class="!mb-0"
    >
      <template #actions>
        <NuxtLink
          to="/app/scans?new=1"
          class="bg-primary text-on-primary hover:bg-primary-slate focus-visible:ring-secondary text-label-lg px-lg py-sm inline-flex items-center gap-2 rounded-[var(--radius-control)] transition-all duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.99]"
        >
          <span class="material-symbols-outlined" :style="{ fontSize: '18px' }" aria-hidden="true"
            >add_circle</span
          >
          New scan
        </NuxtLink>
      </template>
    </DashboardPageHeader>

    <!-- KPI row: score gauge, open findings, critical findings, rule pack -->
    <section
      class="surface-enter surface-enter-delay-1 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <article
        class="card-elevate bg-surface border-outline flex items-center justify-between gap-2 rounded-[var(--radius-card)] border p-4 shadow-[var(--shadow-card)]"
      >
        <div class="flex min-w-0 flex-col gap-1">
          <div class="flex flex-wrap items-center gap-1">
            <span class="text-text-muted text-label-md whitespace-nowrap">Readiness score</span>
            <span
              v-if="grade"
              class="bg-brand-100 text-brand-700 text-mono-sm rounded-full px-2 py-0.5 font-mono whitespace-nowrap"
            >
              grade {{ grade }}
            </span>
          </div>
          <div class="mt-1 flex items-baseline gap-2">
            <span class="text-on-surface font-score text-score-lg tabular-nums">{{
              scoreText
            }}</span>
            <span class="text-text-secondary text-body-sm whitespace-nowrap">
              scanner {{ healthLabel }}
            </span>
          </div>
          <span class="text-text-muted text-body-sm">
            {{ coverage.state === 'full' ? 'Full coverage' : 'Partial coverage' }}
          </span>
        </div>
        <svg viewBox="0 0 64 64" class="h-12 w-12 shrink-0 -rotate-90" aria-hidden="true">
          <circle
            cx="32"
            cy="32"
            :r="RADIUS"
            fill="none"
            stroke="var(--color-ink-200)"
            stroke-width="6"
          />
          <circle
            v-if="score !== null"
            class="ring-draw"
            cx="32"
            cy="32"
            :r="RADIUS"
            fill="none"
            stroke="var(--color-brand-500)"
            stroke-width="6"
            stroke-linecap="round"
            :stroke-dasharray="CIRCUMFERENCE"
            :stroke-dashoffset="ringOffset"
            :style="{
              '--ring-circumference': CIRCUMFERENCE,
              '--ring-offset': ringOffset,
            }"
          />
        </svg>
      </article>

      <article
        class="card-elevate bg-surface border-outline flex flex-col gap-1 rounded-[var(--radius-card)] border p-4 shadow-[var(--shadow-card)]"
      >
        <span class="text-text-muted text-label-md">Open findings</span>
        <div class="mt-1 flex items-baseline gap-2">
          <span class="text-on-surface font-score text-score-lg tabular-nums">{{
            openFindings.length
          }}</span>
          <span class="text-text-secondary text-body-sm"
            >across {{ sections.length }} sections</span
          >
        </div>
        <span class="text-text-muted text-body-sm">{{ criticalOpen }} critical, open now</span>
      </article>

      <article
        class="card-elevate bg-surface border-outline flex flex-col gap-1 rounded-[var(--radius-card)] border p-4 shadow-[var(--shadow-card)]"
      >
        <span class="text-text-muted text-label-md">Critical findings</span>
        <div class="mt-1 flex flex-wrap items-baseline gap-2">
          <span
            class="font-score text-score-lg tabular-nums"
            :class="criticalOpen > 0 ? 'text-critical-text' : 'text-on-surface'"
          >
            {{ criticalOpen }}
          </span>
          <span
            class="text-label-md rounded-full border px-2 py-0.5"
            :class="
              criticalOpen > 0
                ? 'bg-critical-bg border-critical-border text-critical-text'
                : 'bg-success-bg border-success-border text-success-text'
            "
          >
            {{ criticalOpen > 0 ? 'Action needed' : 'None open' }}
          </span>
        </div>
        <span class="text-text-muted text-body-sm">From the latest completed scan</span>
      </article>

      <article
        class="card-elevate bg-surface border-outline flex flex-col gap-1 rounded-[var(--radius-card)] border p-4 shadow-[var(--shadow-card)]"
      >
        <span class="text-text-muted text-label-md">Repositories audited</span>
        <div class="mt-1 flex items-baseline gap-2">
          <span class="text-on-surface font-score text-score-lg tabular-nums">
            {{ repositories ?? '—' }}
          </span>
          <span class="text-text-secondary text-body-sm">
            {{ repositories === 1 ? 'repository' : 'repositories' }}
          </span>
        </div>
        <span class="text-text-muted text-body-sm">
          {{
            props.reposUnavailable
              ? 'Repository list unavailable'
              : latestScanRelative
                ? `Last scan ${latestScanRelative}`
                : 'No completed scan yet'
          }}
        </span>
      </article>
    </section>

    <!-- Readiness by section (7) + severity & fixes (5) -->
    <section class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <SectionCoverageGrid
        :sections="sections"
        class="surface-enter surface-enter-delay-2 lg:col-span-7"
      />

      <div class="surface-enter surface-enter-delay-2 flex min-w-0 flex-col gap-6 lg:col-span-5">
        <section
          aria-labelledby="severity-heading"
          class="card-elevate bg-surface border-outline flex flex-col gap-3 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)]"
        >
          <h2 id="severity-heading" class="text-on-surface text-title-lg font-title">
            Findings by severity
          </h2>
          <SeverityBar :counts="counts" />
        </section>

        <section
          aria-labelledby="activity-heading"
          class="card-elevate bg-surface border-outline surface-enter surface-enter-delay-3 flex flex-col gap-3 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)]"
        >
          <div class="flex items-center justify-between gap-3">
            <h2 id="activity-heading" class="text-on-surface text-title-lg font-title">
              Recent activity
            </h2>
            <NuxtLink to="/app/audit" class="text-secondary text-label-md shrink-0 hover:underline">
              View audit log
            </NuxtLink>
          </div>
          <ul v-if="recentActivityItems.length > 0" class="text-body-sm flex flex-col gap-3">
            <li
              v-for="event in recentActivityItems"
              :key="event.id"
              class="flex items-start justify-between gap-3"
            >
              <span class="text-on-surface min-w-0">
                <strong class="font-medium">{{ event.actor.name ?? event.actor.type }}</strong>
                {{ activityVerb(event.action) }}
                <code class="text-text-secondary text-mono-sm font-mono">{{
                  activityTarget(event)
                }}</code>
              </span>
              <span class="text-text-muted text-mono-sm shrink-0 font-mono tabular-nums">
                {{ relativeTime(event.createdAt) }}
              </span>
            </li>
          </ul>
          <p v-else class="text-text-muted text-body-sm">
            {{
              props.activityUnavailable
                ? 'Recent activity is not available for your role.'
                : 'No recent activity yet.'
            }}
          </p>
        </section>

        <FixFirstList :findings="openFindings" :limit="3" />
      </div>
    </section>

    <ScanTable
      v-if="recentScans?.length"
      title="Recent scans"
      view-all-href="/app/scans"
      :scans="recentScans"
      :can-submit="false"
      :show-filters="false"
      :pagination="{ page: 1, pageSize: 5, totalItems: recentScans.length, totalPages: 1 }"
      status=""
      class="surface-enter surface-enter-delay-2"
    />
  </div>
</template>
