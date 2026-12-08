<script setup lang="ts">
import { computed } from 'vue';

import DsEmptyState from '~/components/ds/DsEmptyState.vue';
import type { OrgDetail } from '~~/shared/org';

const props = withDefaults(
  defineProps<{
    org?: OrgDetail | null;
    orgName?: string;
    loading?: boolean;
    error?: string | null;
  }>(),
  { org: null, orgName: '', loading: false, error: null },
);

const name = computed(() => props.org?.name ?? props.orgName ?? '');
const rows = computed(() => {
  if (!props.org) return [];
  return [
    { label: 'Plan', value: props.org.plan },
    { label: 'Data region', value: props.org.dataRegion },
    { label: 'Retention', value: `${props.org.retentionDays} days` },
    { label: 'Scan concurrency', value: String(props.org.scanConcurrency) },
    { label: 'Your role', value: props.org.role },
    { label: 'Workspace slug', value: props.org.slug },
  ];
});

const TABS = [
  { id: 'org', label: 'Organisation', to: '/app/settings/org' },
  { id: 'repos', label: 'Saved Repositories', to: '/app/repos' },
  { id: 'keys', label: 'API Keys', to: '/app/settings/api-keys' },
  { id: 'usage', label: 'Plan Usage', to: '/app' },
] as const;
</script>

<template>
  <div class="surface-enter min-w-0">
    <header class="mb-6">
      <h1 class="text-on-surface font-headline text-headline-lg">Organisation Settings</h1>
      <p class="text-text-secondary text-body-md mt-1 max-w-prose">
        Manage workspace profile, retention, members &amp; roles, API keys, and plan usage.
      </p>
    </header>

    <div class="border-outline flex flex-wrap items-center gap-6 border-b" role="tablist">
      <NuxtLink
        v-for="tab in TABS"
        :key="tab.id"
        :to="tab.to"
        role="tab"
        :aria-selected="tab.id === 'org'"
        class="text-label-lg -mb-px border-b-2 pb-3 transition-colors"
        :class="
          tab.id === 'org'
            ? 'border-secondary text-on-surface'
            : 'text-text-muted hover:text-on-surface border-transparent'
        "
      >
        {{ tab.label }}
      </NuxtLink>
    </div>

    <p v-if="loading" role="status" class="text-text-muted text-body-md mt-6">Loading settings…</p>
    <p v-else-if="error" role="alert" class="text-critical-text text-body-md mt-6">{{ error }}</p>
    <DsEmptyState v-else-if="name === ''" title="No organisation" class="mt-6" />

    <section
      v-else
      role="tabpanel"
      class="surface-enter surface-enter-delay-1 mt-6 grid gap-6 lg:grid-cols-12"
    >
      <article
        class="bg-surface border-outline rounded-[var(--radius-card)] border p-6 lg:col-span-7"
      >
        <h2 class="text-on-surface font-title text-title-lg">Organisation profile</h2>
        <p class="text-text-secondary text-body-sm mt-1">
          Workspace profile and data-handling defaults for this console.
        </p>
        <dl class="divide-outline mt-4 divide-y">
          <div
            v-for="row in rows"
            :key="row.label"
            class="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
          >
            <dt class="text-text-muted text-body-sm">{{ row.label }}</dt>
            <dd class="text-on-surface text-body-sm font-medium capitalize">{{ row.value }}</dd>
          </div>
        </dl>
      </article>

      <aside class="flex flex-col gap-4 lg:col-span-5">
        <article class="bg-surface border-outline rounded-[var(--radius-card)] border p-6">
          <h2 class="text-on-surface font-title text-title-lg">Team &amp; billing</h2>
          <p class="text-text-secondary text-body-sm mt-2">
            Team access, billing, and spend limits are managed in AWS Settings. Repository
            connections and scans are managed from this console.
          </p>
          <NuxtLink
            to="/app/settings/api-keys"
            class="text-secondary text-label-md mt-3 inline-flex items-center gap-1 hover:underline"
          >
            Manage API keys →
          </NuxtLink>
        </article>
        <article
          class="bg-surface-dark text-on-surface-dark border-primary-slate rounded-[var(--radius-card)] border p-6"
        >
          <p class="text-teal-light text-mono-sm font-mono uppercase">Technical evidence</p>
          <p class="text-on-surface-dark text-body-sm mt-2">
            Readiness reflects static code and IaC evidence only. It is not legal advice or formal
            certification.
          </p>
        </article>
      </aside>
    </section>
  </div>
</template>
