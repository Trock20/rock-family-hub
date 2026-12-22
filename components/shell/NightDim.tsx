"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { melbourneNow } from "@/lib/dates";
import { DIM_LEVEL, DIM_WAKE_MINUTES, isDimHour, KIOSK_MEDIA_QUERY } from "@/lib/kiosk";
import { useMinute } from "@/lib/useClock";
import styles from "./NightDim.module.css";

const WAKE_MS = DIM_WAKE_MINUTES * 60_000;
const CHECK_EVERY_MS = 15_000;

/** Tablet-sized screens and up (the kitchen iPad); phones are left alone. */
function useIsKiosk(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(KIOSK_MEDIA_QUERY);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(KIOSK_MEDIA_QUERY).matches,
    () => false,
  );
}

/**
 * Dims the kiosk overnight (see lib/kiosk.ts for the hours). A tap brightens it
 * for a few minutes; that first tap only wakes the screen, so nothing gets
 * pressed by accident in the dark. Any use keeps it bright.
 */
export default function NightDim() {
  const minute = useMinute();
  const kiosk = useIsKiosk();
  const [now, setNow] = useState(0);
  const [awakeUntil, setAwakeUntil] = useState(0);

  useEffect(() => {
    // Any touch, click or key keeps the screen bright for a while.
    const onActivity = () => setAwakeUntil(Date.now() + WAKE_MS);
    for (const type of ["pointerdown", "keydown"] as const) {
      window.addEventListener(type, onActivity, { capture: true, passive: true });
    }
    // Re-check often enough to dim promptly once the wake time runs out.
    const timer = setInterval(() => setNow(Date.now()), CHECK_EVERY_MS);
    return () => {
      for (const type of ["pointerdown", "keydown"] as const) {
        window.removeEventListener(type, onActivity, { capture: true });
      }
      clearInterval(timer);
    };
  }, []);

  if (minute === null || !kiosk) return null;
  const current = Math.max(now, minute);
  const dimmed = isDimHour(melbourneNow(new Date(current)).hour) && current >= awakeUntil;

  return (
    <div
      className={styles.overlay}
      data-dimmed={dimmed || undefined}
      style={{ "--dim": DIM_LEVEL } as React.CSSProperties}
      aria-hidden={!dimmed}
      onPointerDown={(e) => {
        // The waking tap stops here, so it doesn't press whatever is underneath.
        e.preventDefault();
        e.stopPropagation();
        setAwakeUntil(Date.now() + WAKE_MS);
      }}
    >
      <span className={styles.hint}>Tap to brighten</span>
    </div>
  );
}
