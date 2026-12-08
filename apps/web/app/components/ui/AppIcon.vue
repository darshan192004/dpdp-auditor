<script setup lang="ts">
import { computed } from 'vue';

/**
 * Material Symbols Outlined, the same icon family the Stitch design uses.
 * The component keeps the product's semantic names (`shield-check`, `scans`)
 * and maps them to the ligature the reference screen renders, so every call
 * site stays unchanged while the glyph matches the design 1:1.
 *
 * The font is vendored by `@fontsource-variable/material-symbols-outlined`
 * (imported from main.css) — no CDN request, so the strict CSP still holds.
 */
const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 16 });

const GLYPHS: Record<string, string> = {
  activity: 'monitoring',
  'alert-circle': 'error',
  'alert-triangle': 'warning',
  'arrow-up-right': 'arrow_outward',
  audit: 'receipt_long',
  'badge-check': 'verified',
  'bar-chart-2': 'bar_chart',
  check: 'check',
  'chevron-down': 'keyboard_arrow_down',
  'chevron-left': 'chevron_left',
  'chevron-right': 'chevron_right',
  circle: 'circle',
  'circle-half': 'contrast',
  'clipboard-check': 'fact_check',
  clock: 'schedule',
  cloud: 'cloud',
  code: 'code',
  copy: 'content_copy',
  database: 'database',
  download: 'download',
  'external-link': 'open_in_new',
  'file-text': 'description',
  filter: 'filter_list',
  folder: 'folder_open',
  'help-circle': 'help',
  info: 'info',
  key: 'vpn_key',
  'layout-grid': 'dashboard',
  lightbulb: 'lightbulb',
  lock: 'lock',
  menu: 'menu',
  minus: 'remove',
  overview: 'dashboard',
  play: 'play_arrow',
  plus: 'add',
  repositories: 'folder_open',
  'rotate-ccw': 'undo',
  rules: 'menu_book',
  scans: 'radar',
  search: 'search',
  settings: 'settings',
  'shield-alert': 'gpp_bad',
  'shield-check': 'verified_user',
  target: 'my_location',
  'trending-up': 'trending_up',
  'unfold-more': 'unfold_more',
  users: 'group',
  wave: 'waves',
  wrench: 'build',
  x: 'close',
};

const glyph = computed(() => GLYPHS[props.name] ?? props.name);
</script>

<template>
  <span
    class="material-symbols-outlined shrink-0"
    :style="{
      fontSize: `${size}px`,
      width: `${size}px`,
      height: `${size}px`,
      '--icon-glyph': `'${glyph}'`,
    }"
    aria-hidden="true"
  />
</template>
