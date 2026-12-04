<script setup lang="ts">
withDefaults(
  defineProps<{
    tone?: 'primary' | 'ghost';
    type?: 'button' | 'submit';
    disabled?: boolean;
  }>(),
  {
    tone: 'primary',
    type: 'button',
    disabled: false,
  },
);
</script>

<template>
  <button
    :type="type"
    :disabled="disabled"
    class="focus-visible:ring-brand-500 inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--radius-control)] border px-4 py-2 text-sm font-medium transition-[background-color,border-color,color,transform] duration-[var(--motion-fast)] ease-[var(--ease-out)] focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
    :class="
      tone === 'primary'
        ? 'bg-brand-500 border-brand-500 text-ink-50 hover:bg-brand-600 hover:border-brand-600'
        : 'border-ink-300 bg-surface text-ink-700 hover:bg-surface-raised hover:border-ink-400'
    "
  >
    <slot />
  </button>
</template>
