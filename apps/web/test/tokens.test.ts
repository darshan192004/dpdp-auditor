import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Vitest runs with cwd = apps/web (package script), so resolve from there —
// import.meta.url is not a file: URL in the Nuxt test environment.
const CSS_PATH = join(process.cwd(), 'app/assets/css/main.css');

// Tokens pinned verbatim from docs/design.md §6 — the spec is the source of truth.
// Light-first Precision Console: slate canvas, white surfaces, one teal accent.
const REQUIRED_TOKENS: Record<string, string> = {
  '--color-brand-50': '#f0fdfa',
  '--color-brand-100': '#ccfbf1',
  '--color-brand-500': '#0d9488',
  '--color-brand-600': '#0f766e',
  '--color-brand-700': '#115e59',
  '--color-brand-900': '#0b3b38',
  '--color-canvas': '#f7f9fc',
  '--color-surface': '#ffffff',
  '--color-surface-raised': '#f1f5f9',
  '--color-ink-50': '#ffffff',
  '--color-ink-100': '#f8fafc',
  '--color-ink-200': '#e2e8f0',
  '--color-ink-300': '#cbd5e1',
  '--color-ink-400': '#64748b',
  '--color-ink-500': '#94a3b8',
  '--color-ink-600': '#475569',
  '--color-ink-700': '#263548',
  '--color-ink-800': '#101b2b',
  '--color-ink-900': '#0b1220',
  '--color-risk-critical-bg': '#fee2e2',
  '--color-risk-critical-border': '#fecaca',
  '--color-risk-critical-text': '#991b1b',
  '--color-risk-critical-solid': '#dc2626',
  '--color-risk-high-bg': '#ffedd5',
  '--color-risk-high-border': '#fed7aa',
  '--color-risk-high-text': '#9a3412',
  '--color-risk-high-solid': '#ea580c',
  '--color-risk-medium-bg': '#fef3c7',
  '--color-risk-medium-border': '#fde68a',
  '--color-risk-medium-text': '#92400e',
  '--color-risk-medium-solid': '#d97706',
  '--color-risk-low-bg': '#dbeafe',
  '--color-risk-low-border': '#bfdbfe',
  '--color-risk-low-text': '#1e40af',
  '--color-risk-low-solid': '#2563eb',
  '--color-risk-info-bg': '#e2e8f0',
  '--color-risk-info-border': '#cbd5e1',
  '--color-risk-info-text': '#475569',
  '--color-risk-info-solid': '#64748b',
  '--color-status-compliant-bg': '#d1fae5',
  '--color-status-compliant-border': '#a7f3d0',
  '--color-status-compliant-text': '#065f46',
  '--color-status-partial-bg': '#fef3c7',
  '--color-status-partial-border': '#fde68a',
  '--color-status-partial-text': '#92400e',
  '--color-status-noncompliant-bg': '#fee2e2',
  '--color-status-noncompliant-border': '#fecaca',
  '--color-status-noncompliant-text': '#991b1b',
  '--color-status-na-bg': '#f1f5f9',
  '--color-status-na-border': '#e2e8f0',
  '--color-status-na-text': '#64748b',
  '--color-confidence-direct-bg': '#d1fae5',
  '--color-confidence-direct-text': '#065f46',
  '--color-confidence-inferred-bg': '#dbeafe',
  '--color-confidence-inferred-text': '#1e40af',
  '--color-confidence-advisory-bg': '#f1f5f9',
  '--color-confidence-advisory-text': '#475569',
  '--radius-control': '0.5rem',
  '--radius-card': '0.875rem',
  '--radius-pill': '9999px',
  '--font-sans':
    "'Geist Variable', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif",
  '--font-mono': "'Geist Mono Variable', ui-monospace, 'SFMono-Regular', Menlo, monospace",
};

describe('design tokens (docs/design.md §6)', () => {
  // Prettier normalises quotes (singleQuote: true), so compare quote-agnostically.
  const css = readFileSync(CSS_PATH, 'utf8');
  const normalised = css.replace(/"/g, "'");

  it('uses CSS-first Tailwind 4 configuration', () => {
    expect(normalised).toContain("@import 'tailwindcss'");
    expect(normalised).toContain("@import '@nuxt/ui'");
    expect(css).toContain('@theme');
  });

  it.each(Object.entries(REQUIRED_TOKENS))('defines %s = %s', (token, value) => {
    // Allow flexible whitespace around the colon; quotes normalised above.
    const pattern = new RegExp(
      `${token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*${value
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/"/g, "'")}`,
    );
    expect(normalised).toMatch(pattern);
  });

  it('contains no AI-aesthetic tokens (purple, gradients, glow)', () => {
    // Strip comments first: the rule targets token VALUES, not prose.
    const withoutComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    expect(withoutComments).not.toMatch(/purple|violet|gradient|glow/i);
  });

  it('supports an explicit dark theme without changing semantic token names', () => {
    expect(css).toContain("[data-theme='dark']");
    expect(css).toContain('--color-canvas: #0b1220');
    expect(css).toContain('--color-brand-500: #2dd4bf');
  });
});

const MOTION_TOKENS: Record<string, string> = {
  '--motion-fast': '120ms',
  '--motion-base': '200ms',
  '--motion-slow': '320ms',
  '--ease-out': 'cubic-bezier(0.16, 1, 0.3, 1)',
  '--color-overlay': 'rgb(11 18 32 / 0.42)',
};

describe('motion and overlay tokens', () => {
  const css = readFileSync(CSS_PATH, 'utf8');
  for (const [token, value] of Object.entries(MOTION_TOKENS)) {
    it(`pins ${token} to ${value}`, () => {
      expect(css).toContain(`${token}: ${value}`);
    });
  }
});
