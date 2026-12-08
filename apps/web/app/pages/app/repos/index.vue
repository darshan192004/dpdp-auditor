<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';

import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import EmptyState from '~/components/ui/EmptyState.vue';
import ErrorState from '~/components/ui/ErrorState.vue';
import { useAppContext } from '~/composables/useAppContext';
import {
  RepoInputError,
  validateResolveInput,
  validateSaveInput,
  type RepoListView,
  type ResolvedRepoView,
} from '~~/shared/repo';
import { formatTimestamp } from '~~/shared/scan';

const { org } = useAppContext();
const canManage = computed(() => ['owner', 'admin'].includes(org.value?.role ?? ''));

const search = ref('');
const visibility = ref<'all' | 'public' | 'private'>('all');
const visibleRepos = computed(() => {
  const needle = search.value.trim().toLowerCase();
  return repos.value.filter(
    (repo) =>
      (visibility.value === 'all' || repo.visibility === visibility.value) &&
      (needle === '' || repo.fullName.toLowerCase().includes(needle)),
  );
});

const reposRequest = await useFetch<{ data: RepoListView }>('/api/v1/repos');
const repos = computed(() => reposRequest.data.value?.data.items ?? []);
const loading = computed(() => reposRequest.status.value === 'pending');

const loadError = computed(() => {
  const failure = reposRequest.error.value as {
    data?: { error?: { message?: string; requestId?: string } };
  } | null;
  if (!failure) return null;
  return {
    message: failure.data?.error?.message ?? 'Repositories could not be loaded.',
    requestId: failure.data?.error?.requestId,
  };
});

const form = reactive({ open: false, url: '' });
const resolved = ref<ResolvedRepoView | null>(null);
const pending = ref(false);
const actionError = ref<string | null>(null);
const notice = ref<string | null>(null);
const urlError = ref<string | null>(null);
const urlInput = ref<HTMLInputElement | null>(null);
const urlDescribedBy = computed(() =>
  urlError.value ? 'repo-url-help repo-url-error' : 'repo-url-help',
);

function messageFrom(cause: unknown): string {
  const message = (cause as { data?: { error?: { message?: unknown } } }).data?.error?.message;
  return typeof message === 'string' ? message : 'Something went wrong. Try again.';
}

function resetForm(): void {
  form.open = false;
  form.url = '';
  resolved.value = null;
  actionError.value = null;
  urlError.value = null;
}

function showUrlError(cause: unknown): void {
  urlError.value =
    cause instanceof RepoInputError ? cause.message : 'Enter a valid GitHub repository URL.';
  urlInput.value?.focus();
}

watch(
  () => form.url,
  () => {
    urlError.value = null;
    resolved.value = null;
    actionError.value = null;
  },
);

async function resolveUrl(): Promise<void> {
  actionError.value = null;
  urlError.value = null;
  notice.value = null;
  resolved.value = null;

  let body: { githubUrl: string };
  try {
    body = validateResolveInput({ githubUrl: form.url });
  } catch (cause) {
    showUrlError(cause);
    return;
  }

  pending.value = true;
  try {
    const response = await $fetch<{ data: ResolvedRepoView }>('/api/v1/repos/resolve', {
      method: 'POST',
      body,
    });
    resolved.value = response.data;
  } catch (cause) {
    actionError.value = messageFrom(cause);
  } finally {
    pending.value = false;
  }
}

async function saveRepo(): Promise<void> {
  actionError.value = null;
  urlError.value = null;

  let body: { githubUrl: string };
  try {
    body = validateSaveInput({ githubUrl: form.url });
  } catch (cause) {
    showUrlError(cause);
    return;
  }

  pending.value = true;
  try {
    await $fetch('/api/v1/repos', { method: 'POST', body });
    notice.value = `Connected ${body.githubUrl.replace(/^https:\/\/github\.com\//, '')}.`;
    resetForm();
    await reposRequest.refresh();
  } catch (cause) {
    actionError.value = messageFrom(cause);
  } finally {
    pending.value = false;
  }
}

function formatSize(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
</script>

<template>
  <div class="surface-enter space-y-5">
    <DashboardPageHeader
      title="Repositories"
      subtitle="Manage and monitor public GitHub repositories across your organisation."
    >
      <template v-if="canManage" #actions>
        <button
          type="button"
          class="bg-primary hover:bg-primary-slate focus-visible:ring-secondary text-on-primary inline-flex items-center rounded-[var(--radius-control)] px-4 py-2 text-sm font-medium shadow-[var(--shadow-card)] transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          @click="form.open ? resetForm() : (form.open = true)"
        >
          {{ form.open ? 'Cancel' : 'Connect repository' }}
        </button>
      </template>
    </DashboardPageHeader>

    <section
      aria-label="Repository filters"
      class="bg-surface border-outline surface-enter surface-enter-delay-1 flex flex-col items-stretch justify-between gap-3 rounded-[var(--radius-card)] border p-4 sm:flex-row sm:items-center"
    >
      <label for="repo-search" class="sr-only">Filter repositories</label>
      <input
        id="repo-search"
        v-model="search"
        type="search"
        placeholder="Filter by repository name or owner..."
        class="bg-canvas text-on-surface border-outline-strong placeholder:text-text-muted focus:border-secondary focus:ring-teal-light text-body-md w-full max-w-md rounded-[var(--radius-control)] border px-3 py-2 transition-shadow duration-[var(--motion-fast)] focus:ring-2 focus:outline-none"
      />
      <select
        v-model="visibility"
        aria-label="Filter by visibility"
        class="bg-surface text-on-surface border-outline-strong text-body-sm rounded-[var(--radius-control)] border px-3 py-2"
      >
        <option value="all">All repositories</option>
        <option value="public">Public</option>
        <option value="private">Private</option>
      </select>
    </section>

    <p
      v-if="actionError"
      role="alert"
      class="bg-risk-critical-bg text-risk-critical-text rounded-[var(--radius-control)] px-3 py-2 text-sm"
    >
      {{ actionError }}
    </p>
    <p
      v-else-if="notice"
      role="status"
      class="bg-status-compliant-bg text-status-compliant-text rounded-[var(--radius-control)] px-3 py-2 text-sm"
    >
      {{ notice }}
    </p>

    <section
      v-if="form.open && canManage"
      aria-labelledby="connect-heading"
      class="bg-surface border-outline surface-enter overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
    >
      <div class="border-outline border-b px-5 py-4">
        <h2 id="connect-heading" class="text-ink-900 text-lg font-semibold tracking-tight">
          Connect a repository
        </h2>
        <p class="text-ink-500 mt-1 text-xs">
          Public GitHub repositories only. Scanning reads the default branch — no credentials are
          stored.
        </p>
      </div>
      <form class="space-y-3 px-5 py-5" novalidate @submit.prevent="resolveUrl">
        <div>
          <label for="repo-url" class="text-ink-700 mb-1 block text-xs font-medium">
            Repository URL
          </label>
          <div class="flex flex-col gap-2 sm:flex-row">
            <input
              id="repo-url"
              ref="urlInput"
              v-model="form.url"
              name="githubUrl"
              type="url"
              inputmode="url"
              autocomplete="off"
              placeholder="https://github.com/acme/payments-service"
              :disabled="pending"
              :aria-describedby="urlDescribedBy"
              :aria-invalid="urlError ? 'true' : undefined"
              class="border-outline text-ink-900 placeholder:text-ink-400 focus-visible:ring-brand-500 disabled:bg-ink-100 bg-surface w-full rounded-[var(--radius-control)] border px-3 py-2 font-mono text-sm focus-visible:ring-2 focus-visible:outline-none"
            />
            <button
              type="submit"
              :disabled="pending"
              class="bg-ink-100 text-ink-800 hover:bg-ink-200 focus-visible:ring-brand-500 inline-flex items-center justify-center rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            >
              {{ pending ? 'Checking…' : 'Preview' }}
            </button>
          </div>
          <p id="repo-url-help" class="text-ink-500 mt-1 text-xs">
            Public GitHub repositories only.
          </p>
          <p
            v-if="urlError"
            id="repo-url-error"
            role="alert"
            class="text-risk-critical-text mt-1 text-xs"
          >
            {{ urlError }}
          </p>
        </div>

        <dl
          v-if="resolved"
          class="border-outline bg-surface-raised grid grid-cols-2 gap-3 rounded-[var(--radius-control)] border px-3 py-3 text-sm sm:grid-cols-4"
        >
          <div>
            <dt class="text-ink-500 font-mono text-[11px] tracking-wider uppercase">Repository</dt>
            <dd class="text-ink-800 mt-1 font-mono text-xs">{{ resolved.fullName }}</dd>
          </div>
          <div>
            <dt class="text-ink-500 font-mono text-[11px] tracking-wider uppercase">Branch</dt>
            <dd class="text-ink-800 mt-1 font-mono text-xs">{{ resolved.defaultBranch }}</dd>
          </div>
          <div>
            <dt class="text-ink-500 font-mono text-[11px] tracking-wider uppercase">Size</dt>
            <dd class="text-ink-800 mt-1 text-sm tabular-nums">
              {{ formatSize(resolved.sizeBytes) }}
            </dd>
          </div>
          <div>
            <dt class="text-ink-500 font-mono text-[11px] tracking-wider uppercase">Visibility</dt>
            <dd class="text-ink-800 mt-1 text-sm capitalize">{{ resolved.visibility }}</dd>
          </div>
        </dl>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            :disabled="pending || resolved === null"
            class="bg-primary hover:bg-primary-slate focus-visible:ring-secondary text-on-primary inline-flex items-center rounded-[var(--radius-control)] px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            @click="saveRepo"
          >
            Connect
          </button>
          <button
            type="button"
            :disabled="pending"
            class="text-ink-600 hover:text-ink-900 focus-visible:ring-brand-500 rounded-[var(--radius-control)] px-3 py-1.5 text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:opacity-40"
            @click="resetForm"
          >
            Cancel
          </button>
        </div>
      </form>
    </section>

    <ErrorState
      v-if="loadError"
      :message="loadError.message"
      :request-id="loadError.requestId ?? null"
      @retry="reposRequest.refresh"
    />

    <p v-else-if="loading && repos.length === 0" role="status" class="text-ink-500 text-sm">
      Loading repositories…
    </p>

    <EmptyState
      v-else-if="repos.length === 0"
      title="No repositories connected"
      description="Repositories you connect appear here, with their latest score. Scanning reads the default branch only."
      icon="cloud"
    />

    <section
      v-else
      aria-labelledby="repo-list-heading"
      class="bg-surface border-outline surface-enter surface-enter-delay-1 overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
    >
      <div
        class="border-outline flex flex-wrap items-baseline justify-between gap-2 border-b px-5 py-4"
      >
        <h2 id="repo-list-heading" class="text-on-surface font-title text-title-lg">
          Connected repositories
        </h2>
        <span class="text-text-muted text-body-sm tabular-nums">
          {{ visibleRepos.length }} of {{ repos.length }}
        </span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full table-fixed text-left text-sm">
          <caption class="sr-only">
            Connected repositories, their default branch, visibility, and connection date
          </caption>
          <thead class="bg-surface-secondary border-outline border-b">
            <tr>
              <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                Repository
              </th>
              <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                Default branch
              </th>
              <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                Visibility
              </th>
              <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
                Connected
              </th>
              <th
                scope="col"
                class="text-label-md text-text-secondary px-lg py-md text-right font-medium"
              >
                <span class="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody class="divide-outline divide-y">
            <tr
              v-for="(repo, index) in visibleRepos"
              :key="repo.id"
              class="hover:bg-canvas surface-enter transition-colors"
              :style="{ animationDelay: `${Math.min(index, 8) * 50}ms` }"
            >
              <td class="px-lg py-md">
                <NuxtLink
                  :to="`/app/repos/${encodeURIComponent(repo.id)}`"
                  class="text-secondary focus-visible:ring-secondary text-mono-sm rounded-[var(--radius-control)] font-mono font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  {{ repo.fullName }}
                </NuxtLink>
              </td>
              <td class="text-text-secondary px-lg py-md text-mono-sm font-mono">
                {{ repo.defaultBranch }}
              </td>
              <td class="text-text-secondary px-lg py-md text-body-sm capitalize">
                {{ repo.visibility }}
              </td>
              <td class="text-text-muted px-lg py-md text-mono-sm font-mono tabular-nums">
                {{ formatTimestamp(repo.connectedAt) }}
              </td>
              <td class="px-lg py-md text-right">
                <NuxtLink
                  :to="`/app/repos/${encodeURIComponent(repo.id)}`"
                  class="text-secondary focus-visible:ring-secondary text-label-md rounded-[var(--radius-control)] hover:underline focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
                >
                  Details
                </NuxtLink>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
