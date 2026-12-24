"use client";

import { useMemo, useState } from "react";
import CalendarSheet, { type CalendarSheetTarget } from "@/components/events/CalendarSheet";
import SpecialCard from "@/components/events/SpecialCard";
import { useSpecialDates } from "@/components/events/useSpecialDates";
import { useCalendarEvents } from "@/components/events/useCalendarEvents";
import WeekNav from "@/components/WeekNav";
import { addDays, formatDayMonthShort, formatLongDay, weekDays, weekOf, WEEKDAYS_SHORT, type DateKey } from "@/lib/dates";
import { eventEnd, eventWhenLabel, isMultiDay, overlaps, type CalendarEvent, type EventInput } from "@/lib/events";
import { WHO_LABEL } from "@/lib/people";
import { eventsOnDays, layoutSpans } from "@/lib/spans";
import { useSwipe } from "@/lib/useSwipe";
import { useIdleReset } from "@/lib/kiosk";
import { marksOn, type SpecialDate, type SpecialInput } from "@/lib/specialDates";
import { useToday } from "@/lib/useToday";
import styles from "./WeekView.module.css";

export default function WeekView({
  initialToday,
  initialEvents,
  initialSpecials,
  initialError,
}: {
  initialToday: DateKey;
  initialEvents: CalendarEvent[];
  initialSpecials: SpecialDate[];
  initialError: string | null;
}) {
  const today = useToday(initialToday);
  const [week, setWeek] = useState<DateKey>(() => weekOf(initialToday));
  const [sheet, setSheet] = useState<CalendarSheetTarget | null>(null);
  const special = useSpecialDates(initialSpecials);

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
    // Stay on this week if the event still shows here (e.g. a holiday edited from its second week).
    if (!overlaps(saved, week, addDays(week, 6))) showWeek(weekOf(saved.date));
    setSheet(null);
  };

  const deleteEvent = async (id: string) => {
    await remove(id);
    setSheet(null);
  };

  const saveSpecial = async (input: SpecialInput, id?: string) => {
    await special.save(input, id);
    setSheet(null);
  };

  const deleteSpecial = async (id: string) => {
    await special.remove(id);
    setSheet(null);
  };

  const swipe = useSwipe((direction) => showWeek(addDays(week, direction === "left" ? 7 : -7)));

  // Multi-day events: bars across the top of the columns (on phones, a card in each day instead).
  const { segments } = layoutSpans(eventsOnDays(byDate, days), days);
  /** Rows of bars over a column, so its own events start just below them. */
  const barRows = (col: number) =>
    segments.reduce((rows, s) => (s.start <= col && col <= s.end ? Math.max(rows, s.lane + 1) : rows), 0);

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
              style={{ "--col": i + 1, "--lanes": barRows(i) } as React.CSSProperties}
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
                {marksOn(key, special.specials).map((m) => (
                  <SpecialCard
                    key={m.key}
                    mark={m}
                    compact
                    onEdit={(s) => setSheet({ mode: "special-edit", special: s })}
                  />
                ))}
                {dayEvents.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    // Multi-day events show as bars above; this per-day copy is for phones.
                    className={isMultiDay(e) ? `${styles.event} ${styles.spanCopy}` : styles.event}
                    data-who={e.who}
                    onClick={() => setSheet({ mode: "edit", event: e })}
                    aria-label={`Edit ${e.title}, ${eventWhenLabel(e, key)}, ${WHO_LABEL[e.who]}`}
                  >
                    <span className={styles.eventTime}>{eventWhenLabel(e, key)}</span>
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

        {segments.map((s) => (
          <button
            key={s.event.id}
            type="button"
            className={styles.bar}
            data-who={s.event.who}
            data-from-before={s.fromBefore || undefined}
            data-to-after={s.toAfter || undefined}
            style={{ "--from": s.start + 1, "--to": s.end + 2, "--lane": s.lane } as React.CSSProperties}
            onClick={() => setSheet({ mode: "edit", event: s.event })}
            aria-label={`Edit ${s.event.title}, ${formatDayMonthShort(s.event.date)} to ${formatDayMonthShort(
              eventEnd(s.event),
            )}, ${WHO_LABEL[s.event.who]}`}
          >
            {s.event.title}
          </button>
        ))}
      </div>

      {sheet && (
        <CalendarSheet
          target={sheet}
          today={today}
          onChange={setSheet}
          onSaveEvent={saveEvent}
          onDeleteEvent={deleteEvent}
          onSaveSpecial={saveSpecial}
          onDeleteSpecial={deleteSpecial}
        />
      )}
    </div>
  );
}
