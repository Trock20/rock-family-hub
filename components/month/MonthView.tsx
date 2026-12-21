"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import {
  addMonths,
  formatLongDay,
  formatMonthYear,
  monthGrid,
  monthOf,
  todayKey,
  WEEKDAYS_SHORT,
  type DateKey,
} from "@/lib/dates";
import {
  compareEvents,
  EVENT_COLUMNS,
  eventTimeLabel,
  fetchEventsInRange,
  type CalendarEvent,
  type EventInput,
} from "@/lib/events";
import { WHO_LABEL } from "@/lib/people";
import { createClient } from "@/lib/supabase/client";
import { useMinute } from "@/lib/useClock";
import EventSheet, { type SheetTarget } from "./EventSheet";
import styles from "./MonthView.module.css";

type EventMap = Record<string, CalendarEvent>;

const MAX_PILLS = 2;
// Safety-net refresh for the kiosk (also picks up a new month after midnight).
const RESYNC_EVERY_MS = 2 * 60_000;

function toMap(events: CalendarEvent[]): EventMap {
  return Object.fromEntries(events.map((e) => [e.id, e]));
}

export default function MonthView({
  initialToday,
  initialEvents,
  initialError,
}: {
  initialToday: DateKey;
  initialEvents: CalendarEvent[];
  initialError: string | null;
}) {
  const [supabase] = useState(createClient);

  // "Today" follows the Melbourne clock, so the kiosk rolls over at midnight.
  const minute = useMinute();
  const today = minute === null ? initialToday : todayKey(new Date(minute));

  const [month, setMonth] = useState<DateKey>(() => monthOf(initialToday));
  const [selected, setSelected] = useState<DateKey>(initialToday);
  const [events, setEvents] = useState<EventMap>(() => toMap(initialEvents));
  const [error, setError] = useState<string | null>(initialError);
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  // At midnight, if the old "today" was selected, move along with the clock.
  const [lastToday, setLastToday] = useState(today);
  if (today !== lastToday) {
    setLastToday(today);
    if (selected === lastToday) {
      setSelected(today);
      setMonth(monthOf(today));
    }
  }

  const days = useMemo(() => monthGrid(month), [month]);
  const from = days[0];
  const to = days[days.length - 1];

  const byDate = useMemo(() => {
    const map: Record<DateKey, CalendarEvent[]> = {};
    for (const e of Object.values(events)) (map[e.date] ??= []).push(e);
    for (const list of Object.values(map)) list.sort(compareEvents);
    return map;
  }, [events]);

  // ---------- Loading and live sync ----------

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

  /** Switch the visible month and fetch its events. */
  const showMonth = (next: DateKey) => {
    setMonth(next);
    const grid = monthGrid(next);
    void load(grid[0], grid[grid.length - 1]);
  };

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

  // Realtime: other devices' changes arrive here. Also resync after the iPad
  // wakes, comes back online, or every few minutes, in case a message was missed.
  useEffect(() => {
    let channel: RealtimeChannel | null = null;
    let cancelled = false;

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = supabase
        .channel("events-feed")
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

  // ---------- Create / update / delete ----------

  const saveEvent = async (input: EventInput, id?: string) => {
    const query = id
      ? supabase.from("events").update(input).eq("id", id)
      : supabase.from("events").insert(input);
    const { data, error: saveError } = await query.select(EVENT_COLUMNS).single();
    if (saveError) throw new Error(saveError.message);
    const saved = data as CalendarEvent;
    setEvents((prev) => ({ ...prev, [saved.id]: saved }));
    setSelected(saved.date);
    if (monthOf(saved.date) !== month) showMonth(monthOf(saved.date));
    setSheet(null);
  };

  const deleteEvent = useCallback(
    async (id: string) => {
      const { error: deleteError } = await supabase.from("events").delete().eq("id", id);
      if (deleteError) throw new Error(deleteError.message);
      setEvents((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setSheet(null);
    },
    [supabase],
  );

  // ---------- Navigation ----------

  const goToday = () => {
    showMonth(monthOf(today));
    setSelected(today);
  };

  // Swipe left/right on the grid to change month.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipe.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) showMonth(addMonths(month, dx < 0 ? 1 : -1));
  };

  const selectedEvents = byDate[selected] ?? [];
  const thisMonth = month.slice(0, 7);

  return (
    <div className={styles.layout}>
      <section className={styles.calendar} aria-label="Month calendar">
        <div className={styles.calHeader}>
          <h2 className={styles.monthTitle} aria-live="polite">
            {formatMonthYear(month)}
          </h2>
          <div className={styles.navButtons}>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => showMonth(addMonths(month, -1))}
              aria-label="Previous month"
            >
              <ChevronLeftIcon size={18} />
            </button>
            <button type="button" className={styles.todayButton} onClick={goToday}>
              Today
            </button>
            <button
              type="button"
              className={styles.iconButton}
              onClick={() => showMonth(addMonths(month, 1))}
              aria-label="Next month"
            >
              <ChevronRightIcon size={18} />
            </button>
          </div>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.dows} aria-hidden="true">
          {WEEKDAYS_SHORT.map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div
          className={styles.grid}
          style={{ "--weeks": days.length / 7 } as React.CSSProperties}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {days.map((key) => {
            const dayEvents = byDate[key] ?? [];
            const extra = dayEvents.length - MAX_PILLS;
            const inMonth = key.startsWith(thisMonth);
            const isToday = key === today;
            const count = dayEvents.length;
            return (
              <button
                key={key}
                type="button"
                className={styles.cell}
                data-in-month={inMonth || undefined}
                data-today={isToday || undefined}
                aria-pressed={key === selected}
                aria-label={`${formatLongDay(key)}${isToday ? ", today" : ""}${
                  count ? `, ${count} ${count === 1 ? "event" : "events"}` : ""
                }`}
                onClick={() => setSelected(key)}
              >
                <span className={styles.num}>{Number(key.slice(8))}</span>
                {dayEvents.slice(0, MAX_PILLS).map((e) => (
                  <span key={e.id} className={styles.pill} data-who={e.who} title={`${e.title} · ${WHO_LABEL[e.who]}`}>
                    {e.title}
                  </span>
                ))}
                {extra > 0 && (
                  <span className={styles.more}>
                    +{extra}
                    <span className={styles.moreWord}> more</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <aside className={styles.panel} aria-labelledby="selected-day-heading">
        <div className={styles.eyebrow}>Selected day</div>
        <h2 id="selected-day-heading" className={styles.panelTitle}>
          {formatLongDay(selected)}
        </h2>
        <div className={styles.eventList}>
          {selectedEvents.length === 0 && <p className={styles.empty}>Nothing planned yet.</p>}
          {selectedEvents.map((e) => (
            <button
              key={e.id}
              type="button"
              className={styles.eventCard}
              data-who={e.who}
              onClick={() => setSheet({ mode: "edit", event: e })}
              aria-label={`Edit ${e.title}, ${eventTimeLabel(e)}, ${WHO_LABEL[e.who]}`}
            >
              <span className={styles.eventMeta}>
                {eventTimeLabel(e)} · {WHO_LABEL[e.who]}
              </span>
              <span className={styles.eventTitle}>{e.title}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.addButton}
          onClick={() => setSheet({ mode: "new", date: selected })}
        >
          + Add event this day
        </button>
      </aside>

      {sheet && (
        <EventSheet
          key={sheet.mode === "edit" ? sheet.event.id : `new-${sheet.date}`}
          target={sheet}
          today={today}
          onClose={() => setSheet(null)}
          onSave={saveEvent}
          onDelete={deleteEvent}
        />
      )}
    </div>
  );
}
