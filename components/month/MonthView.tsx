"use client";

import { useMemo, useState } from "react";
import EventSheet, { type SheetTarget } from "@/components/events/EventSheet";
import { useCalendarEvents } from "@/components/events/useCalendarEvents";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import {
  addMonths,
  formatLongDay,
  formatMonthYear,
  monthGrid,
  monthOf,
  WEEKDAYS_SHORT,
  type DateKey,
} from "@/lib/dates";
import { eventTimeLabel, type CalendarEvent, type EventInput } from "@/lib/events";
import { WHO_LABEL } from "@/lib/people";
import { useSwipe } from "@/lib/useSwipe";
import { useIdleReset } from "@/lib/kiosk";
import { useToday } from "@/lib/useToday";
import styles from "./MonthView.module.css";

const MAX_PILLS = 2;

export default function MonthView({
  initialToday,
  initialEvents,
  initialError,
}: {
  initialToday: DateKey;
  initialEvents: CalendarEvent[];
  initialError: string | null;
}) {
  const today = useToday(initialToday);

  const [month, setMonth] = useState<DateKey>(() => monthOf(initialToday));
  const [selected, setSelected] = useState<DateKey>(initialToday);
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

  const { byDate, error, load, save, remove } = useCalendarEvents({ initialEvents, initialError, from, to });

  /** Switch the visible month and fetch its events. */
  const showMonth = (next: DateKey) => {
    setMonth(next);
    const grid = monthGrid(next);
    void load(grid[0], grid[grid.length - 1]);
  };

  const saveEvent = async (input: EventInput, id?: string) => {
    const saved = await save(input, id);
    setSelected(saved.date);
    if (monthOf(saved.date) !== month) showMonth(monthOf(saved.date));
    setSheet(null);
  };

  const deleteEvent = async (id: string) => {
    await remove(id);
    setSheet(null);
  };

  const goToday = () => {
    showMonth(monthOf(today));
    setSelected(today);
  };

  // Kiosk idle: drop any half-finished edit and show this month again.
  useIdleReset(() => {
    setSheet(null);
    goToday();
  });

  // Swipe left/right on the grid to change month.
  const swipe = useSwipe((direction) => showMonth(addMonths(month, direction === "left" ? 1 : -1)));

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
          {...swipe}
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
