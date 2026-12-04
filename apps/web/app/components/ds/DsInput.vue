<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string;
    type?: string;
    placeholder?: string;
  }>(),
  {
    type: 'text',
    placeholder: '',
  },
);

const model = defineModel<string>({ default: '' });
</script>

<template>
  <label class="block">
    <span class="text-ink-600 text-xs font-medium">{{ label }}</span>
    <input
      v-model="model"
      :type="type"
      :placeholder="placeholder"
      class="bg-surface text-ink-900 border-ink-300 placeholder:text-ink-500 focus-visible:ring-brand-500 focus-visible:border-brand-500 mt-1.5 min-h-10 w-full rounded-[var(--radius-control)] border px-3 py-2 text-sm transition-[border-color,box-shadow] duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:outline-none"
    />
  </label>
</template>
