"use client";

import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useEffectEvent } from "react";

export type ChangeType = "INSERT" | "UPDATE" | "DELETE";

// Safety-net refresh for the kiosk, in case a realtime message was missed.
const RESYNC_EVERY_MS = 2 * 60_000;

let channelCount = 0;

/**
 * Keeps a screen in step with a shared table: other devices' changes arrive
 * over Supabase Realtime as they happen, and `resync` runs after the device
 * wakes, comes back online, reconnects, or every couple of minutes.
 */
export function useLiveTable<Row extends { id: string }>(
  supabase: SupabaseClient,
  table: string,
  handlers: {
    onChange: (type: ChangeType, row: Partial<Row>) => void;
    resync: () => void;
  },
) {
  const onChange = useEffectEvent(handlers.onChange);
  const resync = useEffectEvent(handlers.resync);

  useEffect(() => {
    let channel: RealtimeChannel | null = null;
    let cancelled = false;

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      // A unique topic, so a screen that is still unmounting can't take this one down with it.
      channel = supabase
        .channel(`${table}-${++channelCount}`)
        .on("postgres_changes", { event: "*", schema: "public", table }, (payload) => {
          const row = (payload.eventType === "DELETE" ? payload.old : payload.new) as Partial<Row>;
          onChange(payload.eventType as ChangeType, row);
        })
        .subscribe((status) => {
          // Catch up on anything missed while disconnected.
          if (status === "SUBSCRIBED") resync();
        });
    })();

    const onWake = () => {
      if (document.visibilityState === "visible") resync();
    };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);
    const timer = setInterval(onWake, RESYNC_EVERY_MS);

    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
      clearInterval(timer);
    };
  }, [supabase, table]);
}

/** Apply a realtime change to an id-keyed map of rows. */
export function applyRowChange<Row extends { id: string }>(
  prev: Record<string, Row>,
  type: ChangeType,
  row: Partial<Row>,
): Record<string, Row> {
  const id = row.id;
  if (!id) return prev;
  if (type === "DELETE") {
    if (!prev[id]) return prev;
    const next = { ...prev };
    delete next[id];
    return next;
  }
  return { ...prev, [id]: row as Row };
}
