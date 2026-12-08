<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue';

import CommandPalette from '~/components/motion/CommandPalette.vue';
import type { PaletteItem } from '~/components/motion/palette';
import ConsoleSidebar from '~/components/shell/ConsoleSidebar.vue';
import AppIcon from '~/components/ui/AppIcon.vue';
import DsBreadcrumb from '~/components/ds/DsBreadcrumb.vue';
import DsToastHost from '~/components/ds/DsToastHost.vue';
import { useAppContext } from '~/composables/useAppContext';
import { breadcrumbsFor } from '~/utils/breadcrumbs';
import { APP_COMMANDS } from '~/utils/commands';

const route = useRoute();
const crumbs = computed(() => breadcrumbsFor(route.path));

// The topbar mirrors the Stitch shell: workspace identity on the left, search,
// help and the signed-in account on the right. Org and user come from the
// SSR-hydrated app context so the chrome never invents a tenant or a person.
const { user, org } = useAppContext();
const orgName = computed(() => org.value?.name ?? 'Workspace');
const orgInitial = computed(() => orgName.value.trim().charAt(0).toUpperCase() || 'W');
const accountName = computed(() => user.value?.name ?? user.value?.email ?? 'Account');
const accountInitials = computed(() => {
  const source = user.value?.name ?? user.value?.email ?? 'DP';
  const words = source.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'DP';
  const initials = words
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('');
  return initials || 'DP';
});

/** The 21st-style quick switcher stays presentational: data in, events out. */
const paletteItems: readonly PaletteItem[] = APP_COMMANDS.map(({ id, label, to, hint }) => ({
  id,
  label,
  href: to,
  ...(hint === undefined ? {} : { hint }),
}));
const paletteOpen = ref(false);

async function onPaletteNavigate(item: PaletteItem): Promise<void> {
  await navigateTo(item.href);
}

function onCommandKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    paletteOpen.value = !paletteOpen.value;
  }
}

// The rail stays put while the document scrolls; the hamburger collapses it at
// any width. Below lg the rail becomes a drawer so narrow screens keep their
// full content width. `isDesktop` starts true to match the SSR render (the rail
// is hidden below lg by CSS), then tracks the real breakpoint after mount so
// the hamburger icon/aria reflect only the navigation that is actually active.
const desktopOpen = ref(true);
const mobileOpen = ref(false);
const isDesktop = ref(true);
let media: MediaQueryList | null = null;

function syncBreakpoint(): void {
  isDesktop.value = window.matchMedia('(min-width: 1024px)').matches;
  if (isDesktop.value) closeMobile();
}

function onGlobalKeydown(event: KeyboardEvent): void {
  if (event.key === 'Tab' && mobileOpen.value && mobilePanel.value) {
    const controls = [
      ...mobilePanel.value.querySelectorAll<HTMLElement>('a[href],button:not([disabled])'),
    ].filter((el) => el.getClientRects().length);
    const boundary = event.shiftKey ? controls[0] : controls.at(-1);
    if (document.activeElement === boundary) {
      event.preventDefault();
      (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
    }
  }
  if (event.key === 'Escape' && mobileOpen.value) closeMobile();
}

onMounted(() => {
  syncBreakpoint();
  media = window.matchMedia('(min-width: 1024px)');
  media.addEventListener('change', syncBreakpoint);
  window.addEventListener('keydown', onGlobalKeydown);
  window.addEventListener('keydown', onCommandKeydown);
});

onUnmounted(() => {
  media?.removeEventListener('change', syncBreakpoint);
  window.removeEventListener('keydown', onGlobalKeydown);
  window.removeEventListener('keydown', onCommandKeydown);
});

watch(
  () => route.fullPath,
  () => {
    paletteOpen.value = false;
  },
);

const navOpen = computed(() => (isDesktop.value ? desktopOpen.value : mobileOpen.value));

function toggleNav(): void {
  if (isDesktop.value) desktopOpen.value = !desktopOpen.value;
  else mobileOpen.value = !mobileOpen.value;
}

function closeMobile(): void {
  mobileOpen.value = false;
}

// The mobile rail is a dialog: start focus on its close control and give it
// back to the hamburger when it closes.
const mobilePanel = ref<HTMLElement | null>(null);
const hamburger = ref<HTMLButtonElement | null>(null);
let navTrigger: HTMLElement | null = null;

watch(mobileOpen, async (open) => {
  if (!import.meta.client) return;
  if (open) {
    navTrigger = document.activeElement as HTMLElement | null;
    await nextTick();
    mobilePanel.value?.querySelector<HTMLElement>('button')?.focus();
  } else {
    await nextTick();
    (navTrigger ?? hamburger.value)?.focus();
    navTrigger = null;
  }
});
</script>

<template>
  <div class="bg-canvas text-ink-800 min-h-screen overflow-x-clip">
    <a
      href="#main"
      :inert="mobileOpen"
      class="focus-visible:ring-brand-500 focus:bg-surface sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-[var(--radius-control)] focus:px-4 focus:py-2 focus:ring-2"
    >
      Skip to content
    </a>

    <div v-if="desktopOpen" id="app-sidebar" class="fixed inset-y-0 left-0 z-30 hidden lg:block">
      <ConsoleSidebar />
    </div>
    <div
      v-if="mobileOpen"
      id="app-sidebar-mobile"
      class="fixed inset-0 z-40 lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation"
      @keydown.esc="closeMobile"
    >
      <div class="absolute inset-0 bg-[var(--color-overlay)]" @click="closeMobile" />
      <div ref="mobilePanel" class="bg-surface-dark relative h-full w-60 max-w-[85vw]">
        <button
          type="button"
          aria-label="Close navigation menu"
          class="border-primary-slate bg-primary text-on-surface-dark hover:bg-primary-slate absolute top-3 right-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-control)] border"
          @click="closeMobile"
        >
          <AppIcon name="x" :size="18" />
        </button>
        <ConsoleSidebar @navigate="closeMobile" />
      </div>
    </div>

    <div :inert="mobileOpen" class="flex min-h-screen" :class="desktopOpen ? 'lg:pl-60' : ''">
      <div class="flex min-w-0 flex-1 flex-col">
        <header
          class="border-outline bg-surface sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b px-4 lg:px-6"
        >
          <div class="flex min-w-0 items-center gap-3">
            <button
              ref="hamburger"
              type="button"
              class="border-outline hover:bg-surface-raised inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-control)] border transition-colors duration-[var(--motion-fast)] ease-[var(--ease-out)] lg:hidden"
              :aria-label="navOpen ? 'Close navigation' : 'Open navigation'"
              :aria-expanded="navOpen"
              @click="toggleNav"
            >
              <AppIcon :name="navOpen ? 'x' : 'menu'" :size="18" />
            </button>
            <NuxtLink
              to="/app/settings/org"
              class="border-outline bg-canvas hover:border-outline-strong focus-visible:ring-secondary inline-flex min-w-0 items-center gap-2 rounded-[var(--radius-control)] border px-3 py-1.5 transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              <span
                class="bg-primary text-on-primary flex h-5 w-5 shrink-0 items-center justify-center rounded font-mono text-[11px]"
                aria-hidden="true"
              >
                {{ orgInitial }}
              </span>
              <span class="text-on-surface text-label-lg max-w-[11rem] truncate">
                {{ orgName }}
              </span>
              <AppIcon name="unfold-more" :size="16" class="text-text-muted shrink-0" />
            </NuxtLink>
            <div class="hidden min-w-0 lg:block">
              <DsBreadcrumb :crumbs="crumbs" />
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-2">
            <button
              type="button"
              class="border-outline bg-canvas hover:border-outline-strong focus-visible:ring-secondary text-text-muted inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-[var(--radius-control)] border px-2 transition-colors duration-[var(--motion-fast)] ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none md:w-64 md:justify-start md:px-3"
              aria-label="Open command palette"
              aria-keyshortcuts="Meta+K Control+K"
              @click="paletteOpen = true"
            >
              <AppIcon name="search" :size="16" />
              <span class="hidden text-sm md:inline">Search repos, findings, rules…</span>
              <kbd
                class="border-outline bg-surface text-ink-600 ml-auto hidden rounded-[var(--radius-sm)] border px-1.5 py-0.5 font-mono text-[10px] md:inline"
              >
                ⌘K
              </kbd>
            </button>
            <NuxtLink
              to="/app/rules"
              aria-label="Documentation and help"
              class="text-text-secondary hover:bg-surface-raised inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-control)] transition-colors duration-[var(--motion-fast)]"
            >
              <AppIcon name="help-circle" :size="20" />
            </NuxtLink>
            <div class="border-outline flex items-center gap-2 border-l pl-2">
              <span
                class="bg-primary text-on-primary flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                aria-hidden="true"
              >
                {{ accountInitials }}
              </span>
              <span class="text-on-surface text-label-md hidden max-w-[9rem] truncate sm:inline">
                {{ accountName }}
              </span>
            </div>
          </div>
        </header>

        <main
          id="main"
          tabindex="-1"
          class="mx-auto w-full max-w-[1280px] min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-6 lg:py-6"
        >
          <slot />
        </main>
      </div>
    </div>

    <CommandPalette
      :open="paletteOpen"
      :items="paletteItems"
      @close="paletteOpen = false"
      @navigate="onPaletteNavigate"
    />
    <DsToastHost />
  </div>
</template>
