<script setup lang="ts">
import AppIcon from '~/components/ui/AppIcon.vue';

// Landing page — docs/design.md §2 route map ("/", SSG/ISR, public).
// The landing page owns its own header and main landmark, so it must render
// outside the console shell (design.md §2 route map).
definePageMeta({ layout: 'default' });

const STEPS = [
  {
    step: '01',
    title: 'Connect',
    body: 'Point the auditor at a GitHub repository. It reads the default branch only.',
  },
  {
    step: '02',
    title: 'Scan',
    body: 'Semgrep, Checkov, and Gitleaks produce evidence; each finding maps to a DPDPA control.',
  },
  {
    step: '03',
    title: 'Fix',
    body: 'Triage with an audit trail and get a concrete remediation for every open finding.',
  },
] as const;

const SIGNALS = [
  { label: 'Readiness score', value: '82.6', note: 'Out of 100' },
  { label: 'Evidence present', value: '64%', note: 'Controls with code signals' },
  { label: 'Needs review', value: '7', note: 'Partial or missing evidence' },
] as const;

const SEVERITIES = [
  { label: 'Critical', tone: 'bg-risk-critical-solid', width: '9%' },
  { label: 'High', tone: 'bg-risk-high-solid', width: '25%' },
  { label: 'Medium', tone: 'bg-risk-medium-solid', width: '41%' },
  { label: 'Low', tone: 'bg-risk-low-solid', width: '21%' },
  { label: 'Info', tone: 'bg-risk-info-solid', width: '4%' },
] as const;
</script>

<template>
  <div class="bg-canvas flex min-h-screen flex-col">
    <header class="border-outline bg-surface sticky top-0 z-30 border-b">
      <div class="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6">
        <NuxtLink
          to="/"
          class="focus-visible:ring-secondary flex items-center gap-2 rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <span
            class="bg-primary text-on-primary inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-control)]"
            aria-hidden="true"
          >
            <AppIcon name="shield-check" :size="18" class="text-teal-light" />
          </span>
          <span class="text-ink-900 text-sm font-semibold tracking-tight">DPDPA Auditor</span>
        </NuxtLink>

        <nav aria-label="Primary marketing" class="hidden items-center gap-6 lg:flex">
          <a href="#product" class="text-text-secondary hover:text-ink-900 text-sm font-medium">
            Product
          </a>
          <a
            href="#how-it-works"
            class="text-text-secondary hover:text-ink-900 text-sm font-medium"
          >
            How it works
          </a>
          <a href="#coverage" class="text-text-secondary hover:text-ink-900 text-sm font-medium">
            Coverage
          </a>
        </nav>

        <div class="flex items-center gap-2">
          <NuxtLink
            to="/login"
            class="text-text-secondary hover:bg-surface-raised hover:text-ink-900 focus-visible:ring-secondary rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Sign in
          </NuxtLink>
          <NuxtLink
            to="/app"
            class="bg-primary text-on-primary hover:bg-primary-slate focus-visible:ring-secondary inline-flex items-center gap-2 rounded-[var(--radius-control)] px-4 py-2 text-sm font-medium transition-colors duration-[var(--motion-fast)] ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Open dashboard
          </NuxtLink>
        </div>
      </div>
    </header>

    <main id="main" tabindex="-1" class="flex-1">
      <section id="product" class="border-outline bg-surface bg-arch-grid border-b">
        <div
          class="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:py-24"
        >
          <div class="surface-enter flex flex-col gap-5 lg:col-span-6">
            <p
              class="border-outline bg-teal-light text-on-teal-light inline-flex items-center gap-2 self-start rounded-[var(--radius-pill)] border px-3 py-1 font-mono text-[11px]"
            >
              <span class="bg-secondary pulse-dot h-2 w-2 rounded-full" aria-hidden="true" />
              DPDPA 2023 · Shift-left privacy engineering
            </p>
            <h1
              class="text-ink-900 max-w-xl text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-5xl"
            >
              DPDPA GitHub Code Auditor
            </h1>
            <p class="text-text-secondary max-w-prose text-base leading-7 text-pretty">
              Technical evidence for DPDPA controls, drawn straight from your repositories: a
              readiness score, the gaps behind it, and a specific remediation for each one.
            </p>
            <div class="flex flex-wrap items-center gap-3 pt-1">
              <NuxtLink
                to="/app"
                class="bg-primary text-on-primary hover:bg-primary-slate focus-visible:ring-secondary inline-flex items-center gap-2 rounded-[var(--radius-control)] px-5 py-2.5 text-sm font-medium shadow-[var(--shadow-card)] transition-colors duration-[var(--motion-fast)] ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:scale-[0.99]"
              >
                Start your first audit
                <AppIcon name="chevron-right" :size="16" />
              </NuxtLink>
              <NuxtLink
                to="/login"
                class="border-outline-strong bg-surface text-ink-800 hover:bg-surface-raised focus-visible:ring-secondary inline-flex items-center rounded-[var(--radius-control)] border px-4 py-2.5 text-sm font-medium transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
              >
                Sign in
              </NuxtLink>
            </div>
            <p class="text-text-muted max-w-md text-xs leading-5">
              Engineering signals, not legal advice. Section 12 (right to access) is not assessed by
              code.
            </p>
          </div>

          <div class="surface-enter surface-enter-delay-1 lg:col-span-6">
            <section
              aria-label="Example readiness summary"
              class="bg-surface-dark border-primary-slate text-on-surface-dark rounded-[var(--radius-dialog)] border p-5 shadow-[var(--shadow-popover)] sm:p-6"
            >
              <svg
                viewBox="0 0 460 36"
                class="mb-4 h-auto w-full"
                role="img"
                aria-label="Scan flow: repository, then scanners, then readiness summary"
              >
                <rect
                  x="2"
                  y="4"
                  width="110"
                  height="28"
                  rx="5"
                  fill="var(--color-primary)"
                  stroke="var(--color-primary-slate)"
                />
                <text
                  x="57"
                  y="22"
                  text-anchor="middle"
                  fill="var(--color-on-surface-dark)"
                  font-family="var(--font-mono, monospace)"
                  font-size="9"
                >
                  git ls-remote
                </text>
                <line
                  x1="114"
                  y1="18"
                  x2="164"
                  y2="18"
                  stroke="var(--color-brand-500)"
                  stroke-width="2"
                  class="svg-flow"
                />
                <rect
                  x="166"
                  y="4"
                  width="128"
                  height="28"
                  rx="5"
                  fill="var(--color-primary)"
                  stroke="var(--color-brand-500)"
                />
                <text
                  x="230"
                  y="22"
                  text-anchor="middle"
                  fill="var(--color-teal-light)"
                  font-family="var(--font-mono, monospace)"
                  font-size="9"
                >
                  Scanners
                </text>
                <line
                  x1="296"
                  y1="18"
                  x2="346"
                  y2="18"
                  stroke="var(--color-brand-500)"
                  stroke-width="2"
                  class="svg-flow"
                />
                <rect
                  x="348"
                  y="4"
                  width="110"
                  height="28"
                  rx="5"
                  fill="var(--color-primary)"
                  stroke="var(--color-primary-slate)"
                />
                <text
                  x="403"
                  y="22"
                  text-anchor="middle"
                  fill="var(--color-on-surface-dark)"
                  font-family="var(--font-mono, monospace)"
                  font-size="9"
                >
                  Readiness
                </text>
              </svg>
              <div
                class="border-primary-slate flex flex-wrap items-center justify-between gap-2 border-b pb-4"
              >
                <div class="flex items-center gap-2">
                  <AppIcon name="folder" :size="16" class="text-teal-light" />
                  <span class="font-mono text-xs">acme-fintech/payments-api</span>
                  <span
                    class="bg-primary-slate text-teal-light rounded px-2 py-0.5 font-mono text-[11px]"
                  >
                    main · a4f9c2e
                  </span>
                </div>
                <span
                  class="bg-teal-light text-on-teal-light rounded-[var(--radius-pill)] px-2 py-0.5 font-mono text-[11px]"
                >
                  Full coverage
                </span>
              </div>

              <dl class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div
                  v-for="signal in SIGNALS"
                  :key="signal.label"
                  class="bg-primary border-primary-slate rounded-[var(--radius-card)] border p-3"
                >
                  <dt class="text-ink-300 text-[11px]">{{ signal.label }}</dt>
                  <dd
                    class="text-on-surface-dark mt-1 font-mono text-2xl font-semibold tabular-nums"
                  >
                    {{ signal.value }}
                  </dd>
                  <dd class="text-ink-400 mt-0.5 text-[11px]">{{ signal.note }}</dd>
                </div>
              </dl>

              <div class="border-primary-slate mt-5 border-t pt-4">
                <p class="text-ink-300 mb-2 text-[11px]">Findings by severity</p>
                <div class="bg-primary-slate flex h-2.5 gap-1 overflow-hidden rounded-full">
                  <span
                    v-for="severity in SEVERITIES"
                    :key="severity.label"
                    :class="severity.tone"
                    :style="{ width: severity.width }"
                    :title="severity.label"
                  />
                </div>
                <div class="text-ink-300 mt-2 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px]">
                  <span v-for="severity in SEVERITIES" :key="severity.label">
                    {{ severity.label }}
                  </span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </section>

      <section id="how-it-works" class="mx-auto max-w-[1280px] px-4 py-16 sm:px-6">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p class="text-secondary font-mono text-[11px] tracking-[0.14em] uppercase">
              How a scan works
            </p>
            <h2 class="text-ink-900 mt-2 text-2xl font-semibold tracking-tight">
              Three steps from repository to remediation
            </h2>
          </div>
          <span class="text-text-muted font-mono text-xs">3 steps</span>
        </div>
        <ol class="mt-8 grid gap-4 md:grid-cols-3">
          <li
            v-for="item in STEPS"
            :key="item.step"
            class="bg-surface border-outline rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)]"
          >
            <span class="text-secondary font-mono text-xs tabular-nums">{{ item.step }}</span>
            <p class="text-ink-900 mt-2 text-sm font-semibold">{{ item.title }}</p>
            <p class="text-text-muted mt-1.5 text-[13px] leading-5">{{ item.body }}</p>
          </li>
        </ol>
      </section>

      <section id="coverage" class="border-outline bg-surface border-t">
        <div
          class="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-center"
        >
          <div>
            <h2 class="text-ink-900 text-lg font-semibold tracking-tight">
              Coverage is stated with every score
            </h2>
            <p class="text-text-secondary mt-1 max-w-2xl text-sm leading-6">
              A missing control is never silently treated as passing. Coverage, contributing
              findings, and not-assessed sections travel with every readiness figure.
            </p>
          </div>
          <NuxtLink
            to="/app"
            class="bg-primary text-on-primary hover:bg-primary-slate focus-visible:ring-secondary inline-flex shrink-0 items-center gap-2 rounded-[var(--radius-control)] px-4 py-2 text-sm font-medium transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            Open dashboard
            <AppIcon name="chevron-right" :size="16" />
          </NuxtLink>
        </div>
      </section>
    </main>

    <footer class="border-outline border-t px-4 py-6 sm:px-6">
      <p class="text-text-muted mx-auto max-w-[1280px] text-xs">
        Engineering signals, not legal advice.
      </p>
    </footer>
  </div>
</template>
