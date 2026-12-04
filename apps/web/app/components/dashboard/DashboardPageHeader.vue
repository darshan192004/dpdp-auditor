<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>();
</script>

<template>
  <header class="mb-7 flex flex-wrap items-end justify-between gap-4">
    <div class="min-w-0">
      <h1 class="text-ink-900 text-3xl leading-tight font-semibold tracking-tight">{{ title }}</h1>
      <p v-if="subtitle" class="text-ink-500 mt-1.5 max-w-prose text-sm">{{ subtitle }}</p>
    </div>
    <div class="flex flex-wrap items-center gap-2"><slot name="actions" /></div>
  </header>
</template>
