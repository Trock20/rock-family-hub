"use client";

import { useMemo, useState } from "react";
import EventSheet, { type SheetTarget } from "@/components/events/EventSheet";
import { useCalendarEvents } from "@/components/events/useCalendarEvents";
import WeekNav from "@/components/WeekNav";
import { addDays, formatLongDay, weekDays, weekOf, WEEKDAYS_SHORT, type DateKey } from "@/lib/dates";
import { eventTimeLabel, type CalendarEvent, type EventInput } from "@/lib/events";
import { WHO_LABEL } from "@/lib/people";
import { useSwipe } from "@/lib/useSwipe";
import { useIdleReset } from "@/lib/kiosk";
import { useToday } from "@/lib/useToday";
import styles from "./WeekView.module.css";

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

  // Kiosk idle: drop any half-finished edit and show this week again.
  useIdleReset(() => {
    setSheet(null);
    showWeek(weekOf(today));
  });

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

  return (
    <div className={styles.layout}>
      <WeekNav week={week} today={today} onChange={showWeek} />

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
