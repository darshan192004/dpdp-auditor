<script setup lang="ts">
import { computed, ref, watch } from 'vue';

import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsEmptyState from '~/components/ds/DsEmptyState.vue';
import type { AuditLogEntry } from '~~/shared/audit';
import { formatTimestamp } from '~~/shared/scan';

const props = withDefaults(
  defineProps<{
    events: AuditLogEntry[];
    loading?: boolean;
    error?: string | null;
  }>(),
  { loading: false, error: null },
);

const emit = defineEmits<{ 'update:action': [action: string] }>();
const action = ref('');
watch(action, (value) => emit('update:action', value));
const visible = computed(() => {
  const needle = action.value.trim().toLowerCase();
  return needle === ''
    ? props.events
    : props.events.filter((event) =>
        `${event.action} ${event.actor.name ?? ''} ${event.resource.type}`
          .toLowerCase()
          .includes(needle),
      );
});
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader
      title="Audit Logs"
      subtitle="Immutable record of scans, finding triage dispositions, report exports, and membership changes."
    />

    <section
      aria-label="Audit log filters"
      class="bg-surface border-outline surface-enter surface-enter-delay-1 mt-6 flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border p-4"
    >
      <label for="audit-action" class="sr-only">Search audit events</label>
      <input
        id="audit-action"
        v-model="action"
        data-audit-action
        type="search"
        aria-label="Filter audit events"
        placeholder="Search actor, resource ID, or action..."
        class="bg-canvas text-on-surface border-outline-strong placeholder:text-text-muted focus:border-secondary focus:ring-teal-light text-body-sm px-md py-xs min-w-[200px] flex-1 rounded-[var(--radius-control)] border transition-shadow duration-[var(--motion-fast)] focus:ring-2 focus:outline-none"
      />
      <span class="text-text-muted text-mono-sm font-mono tabular-nums">
        {{ visible.length }} {{ visible.length === 1 ? 'event' : 'events' }}
      </span>
    </section>

    <DsEmptyState
      v-if="!loading && !error && visible.length === 0"
      title="No audit events"
      class="mt-6"
    />
    <p v-else-if="loading" role="status" class="text-text-muted text-body-md mt-6">
      Loading audit log…
    </p>
    <p v-else-if="error" role="alert" class="text-critical-text text-body-md mt-6">{{ error }}</p>
    <section
      v-else
      class="bg-surface border-outline surface-enter surface-enter-delay-2 mt-4 overflow-x-auto rounded-[var(--radius-card)] border"
    >
      <table class="w-full min-w-[720px] border-collapse text-left">
        <caption class="sr-only">
          Audit log events
        </caption>
        <thead class="bg-surface-secondary border-outline border-b">
          <tr>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              Timestamp (UTC)
            </th>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              Actor
            </th>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              Action
            </th>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              Resource
            </th>
            <th scope="col" class="text-label-md text-text-secondary px-lg py-md font-medium">
              IP Address
            </th>
          </tr>
        </thead>
        <tbody class="divide-outline divide-y">
          <tr
            v-for="(event, index) in visible"
            :key="event.id"
            class="hover:bg-canvas surface-enter transition-colors duration-[var(--motion-fast)]"
            :style="{ animationDelay: `${Math.min(index, 8) * 40}ms` }"
          >
            <td class="text-text-secondary px-lg py-md text-mono-sm font-mono tabular-nums">
              {{ formatTimestamp(event.createdAt) }}
            </td>
            <td class="text-on-surface px-lg py-md text-body-sm font-medium">
              {{ event.actor.name ?? event.actor.id ?? event.actor.type }}
            </td>
            <td class="text-secondary px-lg py-md text-mono-sm font-mono">{{ event.action }}</td>
            <td class="text-on-surface px-lg py-md text-mono-sm font-mono">
              {{ event.resource.type }}{{ event.resource.id ? `:${event.resource.id}` : '' }}
            </td>
            <td class="text-text-muted px-lg py-md text-mono-sm font-mono tabular-nums">
              {{ event.ip ?? '—' }}
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>
