"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useEffectEvent, useMemo, useState } from "react";
import type { DateKey } from "@/lib/dates";
import {
  compareEvents,
  EVENT_COLUMNS,
  fetchEventsInRange,
  type CalendarEvent,
  type EventInput,
} from "@/lib/events";
import { createClient } from "@/lib/supabase/client";

type EventMap = Record<string, CalendarEvent>;

// Safety-net refresh for the kiosk (also picks up a new range after midnight).
const RESYNC_EVERY_MS = 2 * 60_000;

let feedCount = 0;

function toMap(events: CalendarEvent[]): EventMap {
  return Object.fromEntries(events.map((e) => [e.id, e]));
}

/**
 * Events for the visible date range, kept live: other devices' changes arrive
 * over Supabase Realtime, and the range is re-fetched after the device wakes,
 * comes back online, or every few minutes in case a message was missed.
 */
export function useCalendarEvents({
  initialEvents,
  initialError,
  from,
  to,
}: {
  initialEvents: CalendarEvent[];
  initialError: string | null;
  from: DateKey;
  to: DateKey;
}) {
  const [supabase] = useState(createClient);
  const [events, setEvents] = useState<EventMap>(() => toMap(initialEvents));
  const [error, setError] = useState<string | null>(initialError);

  /** Events grouped by date, each day sorted all-day first, then by time. */
  const byDate = useMemo(() => {
    const map: Record<DateKey, CalendarEvent[]> = {};
    for (const e of Object.values(events)) (map[e.date] ??= []).push(e);
    for (const list of Object.values(map)) list.sort(compareEvents);
    return map;
  }, [events]);

  /** Fetch a date range and replace whatever was held for it. */
  const load = useCallback(
    async (rangeFrom: DateKey, rangeTo: DateKey) => {
      try {
        const rows = await fetchEventsInRange(supabase, rangeFrom, rangeTo);
        setEvents((prev) => {
          const next: EventMap = {};
          for (const e of Object.values(prev)) if (e.date < rangeFrom || e.date > rangeTo) next[e.id] = e;
          for (const r of rows) next[r.id] = r;
          return next;
        });
        setError(null);
      } catch {
        setError("Couldn't refresh the calendar. Check the internet connection.");
      }
    },
    [supabase],
  );

  const resync = useEffectEvent(() => {
    void load(from, to);
  });

  const applyChange = useEffectEvent((type: string, row: Partial<CalendarEvent>) => {
    if (!row.id) return;
    const id = row.id;
    if (type === "DELETE") {
      setEvents((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    } else {
      setEvents((prev) => ({ ...prev, [id]: row as CalendarEvent }));
    }
  });

  useEffect(() => {
    let channel: RealtimeChannel | null = null;
    let cancelled = false;

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      // A unique topic, so a screen that is still unmounting can't take this one down with it.
      channel = supabase
        .channel(`events-${++feedCount}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "events" }, (payload) => {
          const row = (payload.eventType === "DELETE" ? payload.old : payload.new) as Partial<CalendarEvent>;
          applyChange(payload.eventType, row);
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
  }, [supabase]);

  /** Insert or update an event; resolves with the saved row. */
  const save = useCallback(
    async (input: EventInput, id?: string) => {
      const query = id
        ? supabase.from("events").update(input).eq("id", id)
        : supabase.from("events").insert(input);
      const { data, error: saveError } = await query.select(EVENT_COLUMNS).single();
      if (saveError) throw new Error(saveError.message);
      const saved = data as CalendarEvent;
      setEvents((prev) => ({ ...prev, [saved.id]: saved }));
      return saved;
    },
    [supabase],
  );

  const remove = useCallback(
    async (id: string) => {
      const { error: deleteError } = await supabase.from("events").delete().eq("id", id);
      if (deleteError) throw new Error(deleteError.message);
      setEvents((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [supabase],
  );

  return { byDate, error, load, save, remove };
}
