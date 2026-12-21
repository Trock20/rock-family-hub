"use client";

import { useSyncExternalStore } from "react";

/**
 * The current minute (ms since epoch, floored to the minute), updated live.
 * Returns null during server rendering and hydration, so anything time-based
 * renders on the client with the real clock and never mismatches.
 */
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function currentMinute() {
  return Math.floor(Date.now() / 60_000) * 60_000;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => listeners.forEach((l) => l()), 5_000);
  }
  const onVisible = () => document.visibilityState === "visible" && listener();
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    listeners.delete(listener);
    document.removeEventListener("visibilitychange", onVisible);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export function useMinute(): number | null {
  return useSyncExternalStore(subscribe, currentMinute, () => null);
}
