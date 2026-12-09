import { useRef, type TouchEvent } from "react";

/** A flick: far enough, quick enough and mostly sideways (slow drags stay free for charts). */
const MIN_DISTANCE = 60;
const MAX_DURATION = 500;
const MAX_SLOPE = 0.6;

/** True when the touch started inside something that scrolls sideways itself. */
function inHorizontalScroller(target: EventTarget | null, root: Element) {
  for (let el = target as Element | null; el && el !== root; el = el.parentElement) {
    const { overflowX } = getComputedStyle(el);
    if ((overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

/**
 * Touch handlers that step through `options` on a horizontal swipe: left for the
 * next one, right for the previous. Spread the result onto the swipeable area.
 */
export function useSwipeSelect<T>(options: T[], value: T, onChange: (v: T) => void) {
  const start = useRef<{ x: number; y: number; t: number; skip: boolean } | null>(null);

  return {
    onTouchStart(e: TouchEvent) {
      const p = e.touches[0];
      start.current = {
        x: p.clientX,
        y: p.clientY,
        t: Date.now(),
        skip:
          e.touches.length > 1 ||
          // React bubbles touches out of portals (e.g. a dialog opened from here); ignore those.
          !e.currentTarget.contains(e.target as Node) ||
          inHorizontalScroller(e.target, e.currentTarget),
      };
    },
    onTouchEnd(e: TouchEvent) {
      const s = start.current;
      start.current = null;
      if (!s || s.skip) return;
      const p = e.changedTouches[0];
      const dx = p.clientX - s.x;
      const dy = p.clientY - s.y;
      if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dy) > Math.abs(dx) * MAX_SLOPE || Date.now() - s.t > MAX_DURATION)
        return;
      const next = options.indexOf(value) + (dx < 0 ? 1 : -1);
      if (next >= 0 && next < options.length) onChange(options[next]);
    },
  };
}
