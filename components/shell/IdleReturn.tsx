"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";
import { IDLE_RESET_EVENT, IDLE_RETURN_MINUTES, KIOSK_MEDIA_QUERY } from "@/lib/kiosk";

const IDLE_MS = IDLE_RETURN_MINUTES * 60_000;
const CHECK_EVERY_MS = 15_000;
const ACTIVITY_EVENTS = ["pointerdown", "touchstart", "keydown", "wheel"] as const;

/**
 * Sends the kiosk back to Month after IDLE_RETURN_MINUTES without a touch.
 * Open editors are closed without saving first. Renders nothing.
 */
export default function IdleReturn() {
  const router = useRouter();
  const pathname = usePathname();

  const goHome = useEffectEvent(() => {
    window.dispatchEvent(new Event(IDLE_RESET_EVENT));
    if (pathname !== "/") router.push("/");
  });

  useEffect(() => {
    const kiosk = window.matchMedia(KIOSK_MEDIA_QUERY);
    let lastActivity = Date.now();
    let returned = false; // once per idle spell, not every check

    const onActivity = () => {
      lastActivity = Date.now();
      returned = false;
    };
    const check = () => {
      if (returned || !kiosk.matches) return;
      // Compares clock times, so it also works after the iPad has been asleep.
      if (Date.now() - lastActivity >= IDLE_MS) {
        returned = true;
        goHome();
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };

    for (const type of ACTIVITY_EVENTS) window.addEventListener(type, onActivity, { capture: true, passive: true });
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(check, CHECK_EVERY_MS);

    return () => {
      for (const type of ACTIVITY_EVENTS) window.removeEventListener(type, onActivity, { capture: true });
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, []);

  return null;
}
