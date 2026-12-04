<script setup lang="ts">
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
</script>

<template>
  <div class="min-h-screen">
    <header class="border-ink-200 bg-canvas/85 sticky top-0 z-30 border-b backdrop-blur-md">
      <div class="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
        <NuxtLink
          to="/"
          class="focus-visible:ring-brand-500 flex items-center gap-2.5 rounded-[var(--radius-control)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <span
            class="bg-brand-500 text-ink-50 inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] text-xs font-bold shadow-[var(--shadow-card)]"
            aria-hidden="true"
            >DA</span
          >
          <span class="text-ink-900 text-sm font-semibold tracking-tight">DPDPA Auditor</span>
        </NuxtLink>
        <NuxtLink
          to="/login"
          class="text-ink-600 hover:text-ink-900 focus-visible:ring-brand-500 rounded-[var(--radius-control)] text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          Sign in
        </NuxtLink>
      </div>
    </header>

    <main id="main" tabindex="-1" class="mx-auto max-w-6xl px-6 py-16 sm:py-20">
      <div class="grid items-start gap-12 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div>
          <p class="text-brand-700 font-mono text-[11px] tracking-widest uppercase">
            DPDPA readiness workbench
          </p>
          <h1
            class="text-ink-900 mt-3 max-w-xl text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl"
          >
            DPDPA GitHub Code Auditor
          </h1>
          <p class="text-ink-600 mt-5 max-w-xl text-base leading-7">
            Technical evidence for DPDPA controls, drawn straight from your repositories: a
            readiness score, the gaps behind it, and a specific remediation for each one.
          </p>
          <div class="mt-8 flex flex-wrap items-center gap-3">
            <NuxtLink
              to="/app"
              class="bg-brand-500 hover:bg-brand-600 focus-visible:ring-brand-500 text-ink-50 inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-4 py-2.5 text-sm font-medium shadow-[var(--shadow-card)] transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Open dashboard
              <span aria-hidden="true">→</span>
            </NuxtLink>
            <NuxtLink
              to="/login"
              class="bg-surface border-ink-200 text-ink-700 hover:border-ink-300 focus-visible:ring-brand-500 inline-flex items-center rounded-[var(--radius-control)] border px-4 py-2.5 text-sm font-medium shadow-[var(--shadow-card)] transition-[border-color,background-color] duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              Sign in
            </NuxtLink>
          </div>
          <p class="text-ink-500 mt-6 max-w-md text-xs leading-5">
            Engineering signals, not legal advice. Section 12 (right to access) is not assessed by
            code.
          </p>
        </div>

        <div class="space-y-4">
          <section
            aria-label="Example readiness summary"
            class="bg-surface border-ink-200 overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
          >
            <div
              class="border-ink-200 flex items-center justify-between gap-2 border-b px-5 py-3.5"
            >
              <span class="text-ink-900 text-sm font-semibold tracking-tight"
                >Readiness summary</span
              >
              <span
                class="border-brand-100 bg-brand-50 text-brand-700 rounded-[var(--radius-pill)] border px-2 py-0.5 font-mono text-[11px] tracking-wide uppercase"
                >Example</span
              >
            </div>
            <dl
              class="divide-ink-200 grid grid-cols-1 divide-y sm:grid-cols-3 sm:divide-x sm:divide-y-0"
            >
              <div v-for="signal in SIGNALS" :key="signal.label" class="px-5 py-4">
                <dt class="text-ink-500 font-mono text-[11px] tracking-wider uppercase">
                  {{ signal.label }}
                </dt>
                <dd class="text-ink-900 mt-1 text-2xl font-semibold tabular-nums">
                  {{ signal.value }}
                </dd>
                <dd class="text-ink-500 mt-0.5 text-[11px]">{{ signal.note }}</dd>
              </div>
            </dl>
          </section>

          <section
            aria-labelledby="how-heading"
            class="bg-surface border-ink-200 rounded-[var(--radius-card)] border p-5 shadow-[var(--shadow-card)]"
          >
            <div class="border-ink-200 flex items-center justify-between gap-2 border-b pb-3">
              <h2 id="how-heading" class="text-ink-900 text-sm font-semibold tracking-tight">
                How a scan works
              </h2>
              <span class="text-ink-500 font-mono text-[11px]">3 steps</span>
            </div>
            <ol class="divide-ink-200 divide-y">
              <li v-for="item in STEPS" :key="item.step" class="flex gap-4 py-3.5">
                <span class="text-brand-700 font-mono text-xs tabular-nums">{{ item.step }}</span>
                <div class="min-w-0">
                  <p class="text-ink-900 text-sm font-medium">{{ item.title }}</p>
                  <p class="text-ink-500 mt-1 text-xs leading-5">{{ item.body }}</p>
                </div>
              </li>
            </ol>
          </section>
        </div>
      </div>
    </main>
  </div>
</template>
