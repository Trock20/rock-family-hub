"use client";

import { useMemo, useState } from "react";
import EventSheet, { type SheetTarget } from "@/components/events/EventSheet";
import { useCalendarEvents } from "@/components/events/useCalendarEvents";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import {
  addDays,
  formatLongDay,
  formatWeekRange,
  parseKey,
  weekDays,
  weekOf,
  WEEKDAYS_SHORT,
  type DateKey,
} from "@/lib/dates";
import { eventTimeLabel, type CalendarEvent, type EventInput } from "@/lib/events";
import { WHO_LABEL } from "@/lib/people";
import { useSwipe } from "@/lib/useSwipe";
import { useToday } from "@/lib/useToday";
import styles from "./WeekView.module.css";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** "This week", "Next week" or "Last week" when the shown week is close by. */
function relativeWeek(week: DateKey, currentWeek: DateKey): string | null {
  const diff = Math.round((parseKey(week).getTime() - parseKey(currentWeek).getTime()) / WEEK_MS);
  if (diff === 0) return "This week";
  if (diff === 1) return "Next week";
  if (diff === -1) return "Last week";
  return null;
}

export default function WeekView({
  initialToday,
  initialEvents,
  initialError,
}: {
  initialToday: DateKey;
  initialEvents: CalendarEvent[];
  initialError: string | null;
}) {
  const today = useToday(initialToday);
  const [week, setWeek] = useState<DateKey>(() => weekOf(initialToday));
  const [sheet, setSheet] = useState<SheetTarget | null>(null);

  // When Sunday rolls over to Monday, follow along if the old week was showing.
  const [lastToday, setLastToday] = useState(today);
  if (today !== lastToday) {
    setLastToday(today);
    if (week === weekOf(lastToday)) setWeek(weekOf(today));
  }

  const days = useMemo(() => weekDays(week), [week]);
  const { byDate, error, load, save, remove } = useCalendarEvents({
    initialEvents,
    initialError,
    from: days[0],
    to: days[6],
  });

  /** Switch the visible week and fetch its events. */
  const showWeek = (next: DateKey) => {
    setWeek(next);
    void load(next, addDays(next, 6));
  };

  const saveEvent = async (input: EventInput, id?: string) => {
    const saved = await save(input, id);
    if (weekOf(saved.date) !== week) showWeek(weekOf(saved.date));
    setSheet(null);
  };

  const deleteEvent = async (id: string) => {
    await remove(id);
    setSheet(null);
  };

  const swipe = useSwipe((direction) => showWeek(addDays(week, direction === "left" ? 7 : -7)));
  const relative = relativeWeek(week, weekOf(today));

  return (
    <div className={styles.layout}>
      <div className={styles.toolbar}>
        <h2 className={styles.range} aria-live="polite">
          {formatWeekRange(week)}
          {relative && <span className={styles.relative}>{relative}</span>}
        </h2>
        <div className={styles.navButtons}>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => showWeek(addDays(week, -7))}
            aria-label="Previous week"
          >
            <ChevronLeftIcon size={18} />
          </button>
          <button type="button" className={styles.todayButton} onClick={() => showWeek(weekOf(today))}>
            Today
          </button>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => showWeek(addDays(week, 7))}
            aria-label="Next week"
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

      <div className={styles.columns} {...swipe}>
        {days.map((key, i) => {
          const dayEvents = byDate[key] ?? [];
          const label = formatLongDay(key);
          const addHere = () => setSheet({ mode: "new", date: key });
          return (
            <section
              key={key}
              className={styles.column}
              data-today={key === today || undefined}
              data-weekend={i >= 5 || undefined}
              aria-label={`${label}${key === today ? ", today" : ""}`}
            >
              <div className={styles.dayHead}>
                <span className={styles.dow}>{WEEKDAYS_SHORT[i]}</span>
                <span className={styles.num}>{Number(key.slice(8))}</span>
              </div>

              {/* Tapping empty space in the column adds an event that day. */}
              <div
                className={styles.list}
                onClick={(e) => {
                  if (e.target === e.currentTarget) addHere();
                }}
              >
                {dayEvents.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className={styles.event}
                    data-who={e.who}
                    onClick={() => setSheet({ mode: "edit", event: e })}
                    aria-label={`Edit ${e.title}, ${eventTimeLabel(e)}, ${WHO_LABEL[e.who]}`}
                  >
                    <span className={styles.eventTime}>{eventTimeLabel(e)}</span>
                    <span className={styles.eventTitle}>{e.title}</span>
                  </button>
                ))}
              </div>

              <button type="button" className={styles.add} onClick={addHere} aria-label={`Add event on ${label}`}>
                +
              </button>
            </section>
          );
        })}
      </div>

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
