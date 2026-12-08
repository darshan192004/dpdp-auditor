import { onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Counts a metric from zero to its value once, on mount, and re-runs when the
 * value changes. The server/first render uses the real value so hydration
 * matches; the counter only rewinds after the component is mounted.
 *
 * Reduced motion returns the value untouched — no rAF loop, no reflow.
 */
export function useCountUp(
  target: Ref<number | null>,
  options: { duration?: number } = {},
): Ref<number | null> {
  const display = ref<number | null>(target.value);
  const duration = options.duration ?? 800;
  let frame = 0;
  let mounted = false;

  function stop(): void {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
  }

  function run(): void {
    stop();
    const to = target.value;
    if (to === null || !Number.isFinite(to) || prefersReducedMotion()) {
      display.value = to;
      return;
    }

    const from = display.value ?? 0;
    if (Math.abs(to - from) < 0.05) {
      display.value = to;
      return;
    }

    const startedAt = performance.now();
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - startedAt) / duration);
      // Matches the shared ease-out feel without pulling Motion into data views.
      const eased = 1 - Math.pow(1 - progress, 3);
      display.value = from + (to - from) * eased;
      if (progress < 1) frame = requestAnimationFrame(tick);
      else display.value = to;
    };
    frame = requestAnimationFrame(tick);
  }

  onMounted(() => {
    mounted = true;
    display.value = 0;
    run();
  });

  watch(target, () => {
    if (mounted) run();
  });

  onBeforeUnmount(stop);

  return display;
}
