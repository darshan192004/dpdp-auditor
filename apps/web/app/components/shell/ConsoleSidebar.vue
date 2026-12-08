<script setup lang="ts">
import { computed } from 'vue';

import AppIcon from '~/components/ui/AppIcon.vue';
import { useAppContext } from '~/composables/useAppContext';
import { READINESS_NAV, type AppNavItem } from '~/utils/nav';
import { planLabel, type OrgSummary } from '~~/shared/org';

const emit = defineEmits<{ navigate: [] }>();
const route = useRoute();

// The rail mirrors the Stitch shell: workspace navigation on top, plan usage
// and the signed-in workspace at the bottom. Usage comes from the same summary
// endpoint the dashboard reads, so the numbers are never invented.
const { org } = useAppContext();
const summaryRequest = useFetch<{ data: OrgSummary }>('/api/v1/org/summary', {
  key: 'sidebar-org-summary',
  lazy: true,
});
const summary = computed(() => summaryRequest.data.value?.data ?? null);
const plan = computed(() => planLabel(org.value?.plan ?? summary.value?.plan));
const orgName = computed(() => org.value?.name ?? 'Workspace');
const roleLabel = computed(() => {
  const role = org.value?.role;
  if (!role) return 'Member';
  return role.charAt(0).toUpperCase() + role.slice(1);
});
const usage = computed(() => {
  const s = summary.value;
  if (!s) return { used: '—', limit: '—', percent: 0 };
  return {
    used: String(s.scansUsedThisMonth),
    limit: s.scansPerMonth === null ? 'Unlimited' : String(s.scansPerMonth),
    percent:
      s.scansPerMonth && s.scansPerMonth > 0
        ? Math.min(100, Math.round((s.scansUsedThisMonth / s.scansPerMonth) * 100))
        : 0,
  };
});
const retention = computed(() =>
  org.value?.retentionDays ? `${org.value.retentionDays}d retention` : 'Monthly scans',
);

const NAV = [
  { label: 'Overview', to: '/app', icon: 'layout-grid', prefix: '/app' },
  { label: 'Repositories', to: '/app/repos', icon: 'folder', prefix: '/app/repos' },
  { label: 'Scans', to: '/app/scans', icon: 'scans', prefix: '/app/scans' },
  {
    label: 'Remediation',
    to: '/app/remediation',
    icon: 'shield-check',
    prefix: '/app/remediation',
  },
  { label: 'Rules Explorer', to: '/app/rules', icon: 'rules', prefix: '/app/rules' },
  { label: 'Audit Log', to: '/app/audit', icon: 'audit', prefix: '/app/audit' },
  { label: 'Settings', to: '/app/settings/org', icon: 'settings', prefix: '/app/settings' },
] as const;

function isActive(item: (typeof NAV)[number]): boolean {
  return item.to === '/app' ? route.path === '/app' : route.path.startsWith(item.prefix);
}

function isReadinessActive(item: AppNavItem): boolean {
  return route.path.startsWith(item.to);
}

const ITEM =
  'group relative flex items-center gap-md rounded-[var(--radius-control)] px-md py-sm text-label-lg transition-colors duration-[var(--motion-fast)] ease-[var(--ease-out)]';
const ACTIVE = 'bg-primary-slate text-on-surface-dark';
const IDLE = 'text-neutral-border hover:bg-primary hover:text-on-surface-dark';
</script>

<template>
  <aside
    class="bg-surface-dark border-primary-slate text-on-surface-dark flex h-full w-60 flex-col justify-between overflow-y-auto border-r"
    aria-label="Console navigation"
  >
    <div class="gap-xl p-lg flex flex-col">
      <NuxtLink
        to="/app"
        class="focus-visible:ring-brand-500 gap-sm px-sm py-xs flex items-center focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface-dark)] focus-visible:outline-none"
        @click="emit('navigate')"
      >
        <span
          class="bg-secondary text-on-secondary inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)]"
          aria-hidden="true"
        >
          <AppIcon name="shield-check" :size="16" />
        </span>
        <span class="text-on-surface-dark font-title text-title-md truncate">DPDP Auditor</span>
      </NuxtLink>

      <nav aria-label="Primary" class="gap-xs flex flex-col">
        <span class="text-neutral-border px-sm py-xs text-mono-sm font-mono uppercase">
          Workspace
        </span>
        <template v-for="item in NAV" :key="item.to">
          <NuxtLink
            :to="item.to"
            :aria-current="isActive(item) ? 'page' : undefined"
            :class="[ITEM, isActive(item) ? ACTIVE : IDLE]"
            @click="emit('navigate')"
          >
            <AppIcon
              :name="item.icon"
              :size="18"
              :class="
                isActive(item)
                  ? 'text-teal-light'
                  : 'text-neutral-border group-hover:text-teal-light'
              "
            />
            <span class="truncate">{{ item.label }}</span>
          </NuxtLink>

          <template v-if="item.label === 'Remediation'">
            <span class="text-neutral-border px-sm pt-lg pb-xs text-mono-sm font-mono uppercase">
              Readiness
            </span>
            <NuxtLink
              v-for="link in READINESS_NAV"
              :key="link.to"
              :to="link.to"
              :aria-current="isReadinessActive(link) ? 'page' : undefined"
              :class="[ITEM, isReadinessActive(link) ? ACTIVE : IDLE]"
              @click="emit('navigate')"
            >
              <AppIcon
                :name="link.icon"
                :size="18"
                :class="
                  isReadinessActive(link)
                    ? 'text-teal-light'
                    : 'text-neutral-border group-hover:text-teal-light'
                "
              />
              <span class="truncate">{{ link.label }}</span>
            </NuxtLink>
          </template>
        </template>
      </nav>
    </div>

    <div class="border-primary-slate gap-md p-lg flex flex-col border-t">
      <NuxtLink
        to="/health"
        :aria-current="route.path === '/health' ? 'page' : undefined"
        :class="[ITEM, route.path === '/health' ? ACTIVE : IDLE]"
        @click="emit('navigate')"
      >
        <AppIcon
          name="activity"
          :size="18"
          :class="
            route.path === '/health'
              ? 'text-teal-light'
              : 'text-neutral-border group-hover:text-teal-light'
          "
        />
        <span class="truncate">Health</span>
      </NuxtLink>

      <div
        class="bg-primary border-primary-slate gap-sm p-md flex flex-col rounded-[var(--radius-card)] border"
      >
        <div class="gap-sm flex items-center justify-between">
          <span class="text-on-surface-dark text-label-md truncate">{{ plan }} Plan</span>
          <span class="text-teal-light text-mono-sm shrink-0 font-mono tabular-nums">
            {{ usage.used }} / {{ usage.limit }}
          </span>
        </div>
        <div class="bg-primary-slate h-1.5 w-full overflow-hidden rounded-full">
          <div
            class="bg-teal-brand h-full rounded-full transition-[width] duration-[var(--motion-base)] ease-[var(--ease-out)]"
            :style="{ width: `${usage.percent}%` }"
            role="progressbar"
            :aria-label="`Scans this month: ${usage.used} of ${usage.limit}`"
            :aria-valuenow="usage.percent"
            aria-valuemin="0"
            aria-valuemax="100"
          />
        </div>
        <span class="text-neutral-border text-body-sm">Monthly scans · {{ retention }}</span>
      </div>

      <div class="gap-sm px-xs flex items-center justify-between">
        <span class="text-neutral-border text-body-sm truncate">{{ orgName }}</span>
        <span class="text-teal-light text-mono-sm shrink-0 font-mono">{{ roleLabel }}</span>
      </div>
      <p class="text-neutral-border px-xs font-mono text-[10px] leading-relaxed">
        Technical evidence, not legal advice · v2026.10.6
      </p>
    </div>
  </aside>
</template>
