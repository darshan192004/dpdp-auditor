<script setup lang="ts">
import AppIcon from '~/components/ui/AppIcon.vue';
import { READINESS_NAV, type AppNavItem } from '~/utils/nav';

const emit = defineEmits<{ navigate: [] }>();
const route = useRoute();

const NAV = [
  { label: 'Overview', to: '/app', icon: 'layout-grid', prefix: '/app' },
  { label: 'Repositories', to: '/app/repos', icon: 'folder', prefix: '/app/repos' },
  { label: 'Scans', to: '/app/scans', icon: 'search', prefix: '/app/scans' },
  {
    label: 'Remediation',
    to: '/app/remediation',
    icon: 'shield-check',
    prefix: '/app/remediation',
  },
  { label: 'Rules', to: '/app/rules', icon: 'file-text', prefix: '/app/rules' },
  { label: 'Audit', to: '/app/audit', icon: 'clipboard-check', prefix: '/app/audit' },
  { label: 'Settings', to: '/app/settings/org', icon: 'key', prefix: '/app/settings' },
] as const;

function isActive(item: (typeof NAV)[number]): boolean {
  return item.to === '/app' ? route.path === '/app' : route.path.startsWith(item.prefix);
}

function isReadinessActive(item: AppNavItem): boolean {
  return route.path.startsWith(item.to);
}
</script>

<template>
  <aside
    class="bg-surface border-ink-200 flex h-full w-64 flex-col overflow-hidden border-r"
    aria-label="Console navigation"
  >
    <div class="border-ink-200 flex h-16 shrink-0 items-center gap-3 border-b px-5">
      <div
        class="bg-brand-500 text-ink-50 flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)] font-mono text-xs font-bold"
        aria-hidden="true"
      >
        DA
      </div>
      <div class="min-w-0">
        <p class="text-brand-500 font-mono text-[10px] tracking-[0.18em] uppercase">DPDPA</p>
        <p class="text-ink-900 truncate text-sm font-semibold tracking-tight">Precision Console</p>
      </div>
    </div>

    <p
      class="text-ink-400 shrink-0 px-6 pt-5 pb-2 font-mono text-[10px] tracking-[0.18em] uppercase"
    >
      Workspace
    </p>

    <nav aria-label="Primary" class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2">
      <template v-for="item in NAV" :key="item.to">
        <NuxtLink
          :to="item.to"
          :aria-current="isActive(item) ? 'page' : undefined"
          class="relative flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm transition-colors duration-[var(--motion-fast)]"
          :class="
            isActive(item)
              ? 'bg-brand-50 text-brand-900'
              : 'text-ink-600 hover:bg-surface-raised hover:text-ink-900'
          "
          @click="emit('navigate')"
        >
          <span
            v-if="isActive(item)"
            class="bg-brand-500 absolute inset-y-1.5 left-0 w-0.5 rounded-full"
            aria-hidden="true"
          />
          <AppIcon :name="item.icon" :size="17" />
          <span>{{ item.label }}</span>
        </NuxtLink>
        <template v-if="item.label === 'Remediation'">
          <p
            class="text-ink-400 shrink-0 px-3 pt-4 pb-1 font-mono text-[10px] tracking-[0.18em] uppercase"
          >
            Readiness
          </p>
          <NuxtLink
            v-for="link in READINESS_NAV"
            :key="link.to"
            :to="link.to"
            :aria-current="isReadinessActive(link) ? 'page' : undefined"
            class="relative flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm transition-colors duration-[var(--motion-fast)]"
            :class="
              isReadinessActive(link)
                ? 'bg-brand-50 text-brand-900'
                : 'text-ink-600 hover:bg-surface-raised hover:text-ink-900'
            "
            @click="emit('navigate')"
          >
            <span
              v-if="isReadinessActive(link)"
              class="bg-brand-500 absolute inset-y-1.5 left-0 w-0.5 rounded-full"
              aria-hidden="true"
            />
            <AppIcon :name="link.icon" :size="17" />
            <span>{{ link.label }}</span>
          </NuxtLink>
        </template>
      </template>
    </nav>

    <div
      class="border-ink-200 bg-surface-raised m-3 flex shrink-0 items-start gap-2 rounded-[var(--radius-control)] border px-3 py-2.5"
    >
      <AppIcon name="info" :size="14" class="text-brand-500 mt-0.5" />
      <span class="text-ink-500 text-[11px] leading-relaxed"
        >Technical evidence, not legal advice.</span
      >
    </div>
  </aside>
</template>
