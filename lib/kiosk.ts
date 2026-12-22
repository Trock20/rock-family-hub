"use client";

import { useEffect, useEffectEvent } from "react";

/**
 * Kiosk behaviour for the kitchen iPad. Change the numbers here.
 */

/** With nobody touching it for this long, the iPad goes back to Month. */
export const IDLE_RETURN_MINUTES = 20;

/**
 * Only on tablet-sized screens and up: on a phone, reopening the app at the
 * shops shouldn't jump from the shopping list to Month.
 */
export const KIOSK_MEDIA_QUERY = "(min-width: 700px)";

/** Night dimming (Melbourne time): dims from DIM_FROM_HOUR until DIM_UNTIL_HOUR (24-hour clock). */
export const DIM_FROM_HOUR = 19; // 7 pm
export const DIM_UNTIL_HOUR = 7; // 7 am

/** After a tap at night, the screen stays bright for this long without another touch. */
export const DIM_WAKE_MINUTES = 5;

/** How dark the dimmed screen gets: 0 = not at all, 1 = black. */
export const DIM_LEVEL = 0.6;

/** Is this hour inside the dimming window? (Handles windows that run past midnight.) */
export function isDimHour(hour: number): boolean {
  return DIM_FROM_HOUR > DIM_UNTIL_HOUR
    ? hour >= DIM_FROM_HOUR || hour < DIM_UNTIL_HOUR
    : hour >= DIM_FROM_HOUR && hour < DIM_UNTIL_HOUR;
}

/** Sent just before going back to Month, so screens can close half-finished editors. */
export const IDLE_RESET_EVENT = "rfh:idle-reset";

/** Run `reset` when the kiosk goes idle (close sheets, go back to this week, ...). */
export function useIdleReset(reset: () => void) {
  const onReset = useEffectEvent(reset);
  useEffect(() => {
    const handler = () => onReset();
    window.addEventListener(IDLE_RESET_EVENT, handler);
    return () => window.removeEventListener(IDLE_RESET_EVENT, handler);
  }, []);
}
