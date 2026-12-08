<script setup lang="ts">
import AppIcon from '~/components/ui/AppIcon.vue';
</script>

<template>
  <div class="bg-canvas text-ink-800 grid min-h-screen grid-cols-1 lg:grid-cols-2">
    <aside
      class="bg-surface-dark bg-arch-grid-dark text-on-surface-dark border-primary-slate relative flex flex-col justify-between gap-8 overflow-hidden border-b p-6 sm:p-8 lg:min-h-screen lg:border-r lg:border-b-0 lg:p-12"
      aria-label="About DPDP Auditor"
    >
      <div class="surface-enter relative z-10 flex flex-wrap items-center justify-between gap-3">
        <NuxtLink
          to="/"
          class="focus-visible:ring-brand-500 inline-flex items-center gap-2 self-start rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-surface-dark)] focus-visible:outline-none"
        >
          <span
            class="bg-secondary text-on-primary inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)]"
            aria-hidden="true"
          >
            <AppIcon name="shield-check" :size="18" />
          </span>
          <span class="text-on-surface-dark text-sm font-semibold tracking-tight">
            DPDPA Auditor
          </span>
        </NuxtLink>
        <span
          class="bg-primary border-primary-slate text-teal-light inline-flex items-center gap-2 rounded-[var(--radius-pill)] border px-2.5 py-1 font-mono text-[11px]"
        >
          <span class="bg-secondary pulse-ring h-1.5 w-1.5 rounded-full" aria-hidden="true" />
          Identity-only access
        </span>
      </div>

      <div class="surface-enter surface-enter-delay-1 relative z-10 flex max-w-lg flex-col gap-5">
        <h1 class="text-on-surface-dark text-3xl leading-tight font-semibold tracking-tight">
          Privacy engineering evidence, directly from your code.
        </h1>
        <p class="text-ink-300 text-base leading-7">
          Turn Semgrep, Checkov, and Gitleaks output into DPDPA clause mappings, reproducible
          readiness scores, and developer-ready fixes.
        </p>

        <div class="bg-primary border-primary-slate rounded-[var(--radius-card)] border p-4">
          <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span class="text-teal-light font-mono text-[11px] tracking-wider uppercase">
              Identity-only handshake
            </span>
            <span class="text-ink-400 font-mono text-[11px]">scope: read:user</span>
          </div>
          <svg
            viewBox="0 0 420 68"
            class="h-auto w-full"
            role="img"
            aria-label="OAuth identity is verified for the org session, then an ephemeral scan runs with no source retained"
          >
            <rect
              x="4"
              y="12"
              width="112"
              height="44"
              rx="6"
              fill="var(--color-surface-dark)"
              stroke="var(--color-primary-slate)"
              stroke-width="1.2"
            />
            <text
              x="60"
              y="31"
              text-anchor="middle"
              fill="var(--color-on-surface-dark)"
              font-family="var(--font-mono, monospace)"
              font-size="10"
            >
              GitHub OAuth
            </text>
            <text
              x="60"
              y="45"
              text-anchor="middle"
              fill="var(--color-teal-light)"
              font-family="var(--font-mono, monospace)"
              font-size="9"
            >
              read:user only
            </text>
            <line
              x1="118"
              y1="34"
              x2="154"
              y2="34"
              stroke="var(--color-brand-500)"
              stroke-width="2"
              class="svg-flow"
            />
            <polygon points="152,30 160,34 152,38" fill="var(--color-brand-500)" />
            <rect
              x="162"
              y="12"
              width="108"
              height="44"
              rx="6"
              fill="var(--color-surface-dark)"
              stroke="var(--color-brand-500)"
              stroke-width="1.2"
            />
            <text
              x="216"
              y="31"
              text-anchor="middle"
              fill="var(--color-on-surface-dark)"
              font-family="var(--font-mono, monospace)"
              font-size="10"
            >
              Org Session
            </text>
            <text
              x="216"
              y="45"
              text-anchor="middle"
              fill="var(--color-ink-300)"
              font-family="var(--font-mono, monospace)"
              font-size="9"
            >
              RBAC verified
            </text>
            <line
              x1="272"
              y1="34"
              x2="308"
              y2="34"
              stroke="var(--color-brand-500)"
              stroke-width="2"
              class="svg-flow"
            />
            <polygon points="306,30 314,34 306,38" fill="var(--color-brand-500)" />
            <rect
              x="316"
              y="12"
              width="100"
              height="44"
              rx="6"
              fill="var(--color-surface-dark)"
              stroke="var(--color-primary-slate)"
              stroke-width="1.2"
            />
            <text
              x="366"
              y="31"
              text-anchor="middle"
              fill="var(--color-on-surface-dark)"
              font-family="var(--font-mono, monospace)"
              font-size="10"
            >
              Scan run
            </text>
            <text
              x="366"
              y="45"
              text-anchor="middle"
              fill="var(--color-teal-light)"
              font-family="var(--font-mono, monospace)"
              font-size="9"
            >
              no source kept
            </text>
          </svg>
        </div>

        <div
          class="bg-primary border-primary-slate flex flex-col gap-4 rounded-[var(--radius-card)] border p-4"
        >
          <div class="flex items-start gap-3">
            <AppIcon name="lock" :size="20" class="text-teal-light mt-0.5" />
            <div>
              <p class="text-on-surface-dark text-sm font-semibold">Identity-only GitHub OAuth</p>
              <p class="text-ink-300 mt-1 text-[13px] leading-5">
                We request your GitHub identity only. No repository write access is requested.
              </p>
            </div>
          </div>
          <div class="flex items-start gap-3">
            <AppIcon name="shield-check" :size="20" class="text-teal-light mt-0.5" />
            <div>
              <p class="text-on-surface-dark text-sm font-semibold">Zero source-code retention</p>
              <p class="text-ink-300 mt-1 text-[13px] leading-5">
                Scanned source is never stored or transmitted; only derived findings are kept.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div
        class="border-primary-slate text-ink-300 relative z-10 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs"
      >
        <span class="font-mono">Rule pack v2026.10.6</span>
        <span>Technical evidence · Not legal advice</span>
      </div>
    </aside>

    <main
      id="main"
      tabindex="-1"
      class="flex items-center justify-center px-4 py-10 sm:px-6 lg:p-10"
    >
      <div
        class="surface-enter surface-enter-delay-1 bg-surface border-outline w-full max-w-md rounded-[var(--radius-dialog)] border p-6 shadow-[var(--shadow-card)] sm:p-8"
      >
        <slot />
      </div>
    </main>
  </div>
</template>
