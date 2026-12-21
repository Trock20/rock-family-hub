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
