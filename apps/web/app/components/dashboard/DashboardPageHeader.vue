<script setup lang="ts">
defineProps<{ title: string; subtitle?: string }>();
</script>

<template>
  <header class="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
    <div class="min-w-0">
      <h1 class="text-on-surface font-headline text-headline-lg">{{ title }}</h1>
      <p v-if="subtitle" class="text-text-secondary text-body-md mt-1 max-w-prose">
        {{ subtitle }}
      </p>
    </div>
    <div class="flex flex-wrap items-center gap-2 self-start"><slot name="actions" /></div>
  </header>
</template>
