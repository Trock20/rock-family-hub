"use client";

import { useRef } from "react";

/**
 * Horizontal swipe detection for touch screens. Spread the returned handlers on
 * an element; taps and vertical scrolls are left alone.
 */
export function useSwipe(onSwipe: (direction: "left" | "right") => void) {
  const start = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart(e: React.TouchEvent) {
      const t = e.touches[0];
      start.current = { x: t.clientX, y: t.clientY };
    },
    onTouchEnd(e: React.TouchEvent) {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - from.x;
      const dy = t.clientY - from.y;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 50) onSwipe(dx < 0 ? "left" : "right");
    },
  };
}
