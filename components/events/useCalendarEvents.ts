"use client";

import { useCallback, useMemo, useState } from "react";
import type { DateKey } from "@/lib/dates";
import {
  compareEvents,
  EVENT_COLUMNS,
  eventDays,
  fetchEventsInRange,
  overlaps,
  type CalendarEvent,
  type EventInput,
} from "@/lib/events";
import { createClient } from "@/lib/supabase/client";
import { applyRowChange, useLiveTable } from "@/lib/useLiveTable";

type EventMap = Record<string, CalendarEvent>;

function toMap(events: CalendarEvent[]): EventMap {
  return Object.fromEntries(events.map((e) => [e.id, e]));
}

/**
 * Events for the visible date range, kept live across devices.
 * `from`/`to` is the range being shown; it is what gets re-fetched on resync.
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

  /** Events grouped by every day they cover; each day sorted spans first, then all-day, then by time. */
  const byDate = useMemo(() => {
    const map: Record<DateKey, CalendarEvent[]> = {};
    for (const e of Object.values(events)) for (const day of eventDays(e)) (map[day] ??= []).push(e);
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
          for (const e of Object.values(prev)) if (!overlaps(e, rangeFrom, rangeTo)) next[e.id] = e;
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

  useLiveTable<CalendarEvent>(supabase, "events", {
    onChange: (type, row) => setEvents((prev) => applyRowChange(prev, type, row)),
    resync: () => void load(from, to),
  });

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
      setEvents((prev) => applyRowChange<CalendarEvent>(prev, "DELETE", { id }));
    },
    [supabase],
  );

  return { byDate, error, load, save, remove };
}
