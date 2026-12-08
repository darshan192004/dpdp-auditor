<script setup lang="ts">
withDefaults(defineProps<{ title?: string; message?: string }>(), {
  title: 'Nothing here yet',
  message: '',
});
</script>

<template>
  <div
    role="status"
    class="bg-surface border-outline rounded-[var(--radius-card)] border p-10 text-center"
  >
    <div
      class="bg-brand-50 text-brand-600 mx-auto mb-4 grid h-12 w-12 place-items-center rounded-[var(--radius-card)]"
    >
      <span class="font-mono text-lg" aria-hidden="true">—</span>
    </div>
    <p class="text-ink-900 text-sm font-semibold">{{ title }}</p>
    <p v-if="message" class="text-ink-500 mx-auto mt-1.5 max-w-prose text-sm">{{ message }}</p>
    <slot />
  </div>
</template>
