<script setup lang="ts">
const props = defineProps<{ options: string[]; modelValue: string[] }>();
const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>();

function toggle(option: string): void {
  const next = props.modelValue.includes(option)
    ? props.modelValue.filter((item) => item !== option)
    : [...props.modelValue, option];
  emit('update:modelValue', next);
}
</script>

<template>
  <div class="flex flex-wrap gap-2" role="group" aria-label="Filter findings">
    <button
      v-for="option in options"
      :key="option"
      type="button"
      class="focus-visible:ring-brand-500 rounded-[var(--radius-pill)] border px-3 py-1 text-xs font-medium transition-colors duration-[var(--motion-fast)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
      :class="
        modelValue.includes(option)
          ? 'border-brand-500 bg-brand-50 text-brand-900'
          : 'border-outline-strong bg-surface text-ink-600 hover:border-ink-400 hover:text-ink-900'
      "
      :aria-pressed="modelValue.includes(option)"
      @click="toggle(option)"
    >
      {{ option }}
    </button>
  </div>
</template>
