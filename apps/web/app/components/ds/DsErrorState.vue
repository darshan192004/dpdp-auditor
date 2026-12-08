<script setup lang="ts">
import DsButton from './DsButton.vue';

withDefaults(defineProps<{ message?: string; requestId?: string }>(), {
  message: 'Something went wrong.',
  requestId: '',
});

defineEmits<{ retry: [] }>();
</script>

<template>
  <div
    role="alert"
    class="border-risk-critical-border bg-risk-critical-bg rounded-[var(--radius-card)] border p-5"
  >
    <p class="text-risk-critical-text text-sm font-medium">{{ message }}</p>
    <p v-if="requestId" class="text-ink-500 mt-1 font-mono text-xs">ID {{ requestId }}</p>
    <DsButton class="mt-4" tone="ghost" @click="$emit('retry')">Retry</DsButton>
  </div>
</template>
