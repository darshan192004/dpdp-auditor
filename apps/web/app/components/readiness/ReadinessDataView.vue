<script setup lang="ts">
import DashboardPageHeader from '~/components/dashboard/DashboardPageHeader.vue';
import DsEmptyState from '~/components/ds/DsEmptyState.vue';

defineProps<{
  title: string;
  summary: string;
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
}>();
</script>

<template>
  <div class="surface-enter min-w-0">
    <DashboardPageHeader :title="title" :subtitle="summary" />

    <DsEmptyState v-if="rows.length === 0" title="No rows for this scan" />

    <div
      v-else
      class="bg-surface border-outline surface-enter surface-enter-delay-1 overflow-hidden rounded-[var(--radius-card)] border shadow-[var(--shadow-card)]"
    >
      <div class="overflow-x-auto">
        <table class="w-full min-w-[560px] text-left text-sm">
          <thead
            class="bg-surface-raised text-ink-500 border-outline border-b font-mono text-[11px] tracking-wider uppercase"
          >
            <tr>
              <th
                v-for="column in columns"
                :key="column"
                scope="col"
                class="px-5 py-2.5 font-medium"
              >
                {{ column }}
              </th>
            </tr>
          </thead>
          <tbody class="divide-outline divide-y">
            <tr
              v-for="(row, index) in rows"
              :key="index"
              class="hover:bg-surface-raised surface-enter transition-colors duration-[var(--motion-fast)]"
              :style="{ animationDelay: `${Math.min(index, 8) * 40}ms` }"
            >
              <td
                v-for="column in columns"
                :key="column"
                class="text-ink-700 px-5 py-2.5 font-mono text-xs break-words"
              >
                {{ row[column] ?? '—' }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
