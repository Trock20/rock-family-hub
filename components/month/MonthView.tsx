"use client";

import { Fragment, useMemo, useState } from "react";
import CalendarSheet, { type CalendarSheetTarget } from "@/components/events/CalendarSheet";
import SpecialCard from "@/components/events/SpecialCard";
import { useSpecialDates } from "@/components/events/useSpecialDates";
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
import { eventWhenLabel, isMultiDay, occursOn, overlaps, type CalendarEvent, type EventInput } from "@/lib/events";
import { WHO_LABEL } from "@/lib/people";
import { eventsOnDays, layoutSpans } from "@/lib/spans";
import { useSwipe } from "@/lib/useSwipe";
import { useIdleReset } from "@/lib/kiosk";
import { marksOn, type SpecialDate, type SpecialInput } from "@/lib/specialDates";
import { useToday } from "@/lib/useToday";
import styles from "./MonthView.module.css";

const MAX_PILLS = 2;

export default function MonthView({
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

  const [month, setMonth] = useState<DateKey>(() => monthOf(initialToday));
  const [selected, setSelected] = useState<DateKey>(initialToday);
  const [sheet, setSheet] = useState<CalendarSheetTarget | null>(null);
  const special = useSpecialDates(initialSpecials);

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
    // Stay put if it still shows here (e.g. a holiday edited from its later days).
    if (!occursOn(saved, selected)) setSelected(saved.date);
    if (!overlaps(saved, from, to)) showMonth(monthOf(saved.date));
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
  const selectedMarks = marksOn(selected, special.specials);

  // Week rows, each with its multi-day bars laid out in lanes, and whether it has special dates.
  const weeks = Array.from({ length: days.length / 7 }, (_, w) => {
    const week = days.slice(w * 7, w * 7 + 7);
    return {
      week,
      segments: layoutSpans(eventsOnDays(byDate, week), week).segments,
      markRow: week.some((d) => marksOn(d, special.specials).length > 0),
    };
  });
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
          {weeks.map(({ week, segments, markRow }, w) => {
            // A week with a special date gives its top slot to a row of special-date labels.
            const slots = MAX_PILLS - (markRow ? 1 : 0);
            return (
            <Fragment key={week[0]}>
              {week.map((key, col) => {
                const dayEvents = byDate[key] ?? [];
                const marks = marksOn(key, special.specials);
                const markTitle = marks.map((m) => `${m.icon} ${m.text}`).join("\n");
                // Bars covering this day take the next slots; one-day events fill what's left.
                const covering = segments.filter((s) => s.start <= col && col <= s.end);
                const barSlots = covering.reduce((n, s) => (s.lane < slots ? Math.max(n, s.lane + 1) : n), 0);
                const hiddenBars = covering.filter((s) => s.lane >= slots).length;
                const singles = dayEvents.filter((e) => !isMultiDay(e));
                const shown = singles.slice(0, slots - barSlots);
                const extra = singles.length - shown.length + hiddenBars;
                const inMonth = key.startsWith(thisMonth);
                const isToday = key === today;
                const count = dayEvents.length;
                return (
                  <button
                    key={key}
                    type="button"
                    className={styles.cell}
                    style={{ gridRow: w + 1, gridColumn: col + 1 }}
                    data-in-month={inMonth || undefined}
                    data-today={isToday || undefined}
                    aria-pressed={key === selected}
                    aria-label={`${formatLongDay(key)}${isToday ? ", today" : ""}${
                      count ? `, ${count} ${count === 1 ? "event" : "events"}` : ""
                    }`}
                    onClick={() => setSelected(key)}
                  >
                    <span className={styles.dayTop}>
                      <span className={styles.num}>{Number(key.slice(8))}</span>
                      {/* Phones: just the icons beside the day number. */}
                      {marks.length > 0 && (
                        <span className={styles.markIcons} aria-hidden="true">
                          {marks.slice(0, 2).map((m) => m.icon).join("")}
                        </span>
                      )}
                    </span>
                    {markRow &&
                      (marks[0] ? (
                        <span className={styles.markRow} title={markTitle}>
                          <span aria-hidden="true">{marks[0].icon}</span>
                          <span className={styles.markText}>{marks[0].label}</span>
                          {marks.length > 1 && <span className={styles.markMore}>+{marks.length - 1}</span>}
                        </span>
                      ) : (
                        <span className={styles.slot} data-mark-row aria-hidden="true" />
                      ))}
                    {Array.from({ length: barSlots }, (_, i) => (
                      <span key={`slot-${i}`} className={styles.slot} aria-hidden="true" />
                    ))}
                    {shown.map((e) => (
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
              {segments
                .filter((s) => s.lane < slots)
                .map((s) => (
                  // Drawn over the day cells; taps fall through to the day underneath.
                  <span
                    key={`${s.event.id}-${w}`}
                    className={styles.bar}
                    data-who={s.event.who}
                    data-from-before={s.fromBefore || undefined}
                    data-to-after={s.toAfter || undefined}
                    style={
                      {
                        gridRow: w + 1,
                        gridColumn: `${s.start + 1} / ${s.end + 2}`,
                        "--lane": s.lane,
                        "--mark-row": markRow ? 1 : 0,
                      } as React.CSSProperties
                    }
                    aria-hidden="true"
                  >
                    {s.event.title}
                  </span>
                ))}
            </Fragment>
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
          {selectedMarks.map((m) => (
            <SpecialCard key={m.key} mark={m} onEdit={(s) => setSheet({ mode: "special-edit", special: s })} />
          ))}
          {selectedEvents.length === 0 && selectedMarks.length === 0 && <p className={styles.empty}>Nothing planned yet.</p>}
          {selectedEvents.map((e) => (
            <button
              key={e.id}
              type="button"
              className={styles.eventCard}
              data-who={e.who}
              onClick={() => setSheet({ mode: "edit", event: e })}
              aria-label={`Edit ${e.title}, ${eventWhenLabel(e, selected)}, ${WHO_LABEL[e.who]}`}
            >
              <span className={styles.eventMeta}>
                {eventWhenLabel(e, selected)} · {WHO_LABEL[e.who]}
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
