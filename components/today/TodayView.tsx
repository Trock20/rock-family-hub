"use client";

import Link from "next/link";
import { useState } from "react";
import { useBills } from "@/components/bills/useBills";
import { useChores } from "@/components/chores/useChores";
import CalendarSheet, { type CalendarSheetTarget } from "@/components/events/CalendarSheet";
import SpecialCard from "@/components/events/SpecialCard";
import { useSpecialDates } from "@/components/events/useSpecialDates";
import { marksOn, type SpecialDate, type SpecialInput } from "@/lib/specialDates";
import { useCalendarEvents } from "@/components/events/useCalendarEvents";
import { CheckIcon } from "@/components/icons";
import { useMealPlan } from "@/components/meals/useMealPlan";
import { addDays, type DateKey } from "@/lib/dates";
import { billStatus, formatDueDate, formatMoney, paidToday, type Bill } from "@/lib/bills";
import { isDueOn, type Chore, type ChoreCompletion } from "@/lib/chores";
import { dayOfSpan, eventTimeLabel, isMultiDay, type CalendarEvent, type EventInput } from "@/lib/events";
import { mealKey, type Meal } from "@/lib/meals";
import { WHO_LABEL } from "@/lib/people";
import { useIdleReset } from "@/lib/kiosk";
import { useToday } from "@/lib/useToday";
import styles from "./TodayView.module.css";

export type TodayData = {
  today: DateKey;
  events: CalendarEvent[];
  meals: Meal[];
  chores: Chore[];
  completions: ChoreCompletion[];
  bills: Bill[];
  specials: SpecialDate[];
  errors: string[];
};

/** The short chip on "Bills due soon". */
function billChip(bill: Bill, today: DateKey): string {
  if (bill.due_date < today) return "Overdue";
  if (bill.due_date === today) return "Today";
  if (bill.due_date === addDays(today, 1)) return "Tomorrow";
  return formatDueDate(bill.due_date);
}

/** The morning glance: today's events, meals, chores and bills due soon. */
export default function TodayView({ initial }: { initial: TodayData }) {
  const today = useToday(initial.today);

  const events = useCalendarEvents({
    initialEvents: initial.events,
    initialError: null,
    from: today,
    to: today,
  });
  const meals = useMealPlan({ initialMeals: initial.meals, initialError: null, from: today, to: today });
  const chores = useChores({
    initialChores: initial.chores,
    initialCompletions: initial.completions,
    initialError: null,
    today,
  });
  const bills = useBills({ initialBills: initial.bills, initialError: null, today });

  const [sheet, setSheet] = useState<CalendarSheetTarget | null>(null);
  const special = useSpecialDates(initial.specials);
  useIdleReset(() => setSheet(null));

  const todaysEvents = events.byDate[today] ?? [];
  /** "Family", or "Family · Day 3 of 7" for a holiday that spans several days. */
  const whoLine = (e: CalendarEvent) => {
    if (!isMultiDay(e)) return WHO_LABEL[e.who];
    const { day, total } = dayOfSpan(e, today);
    return `${WHO_LABEL[e.who]} · Day ${day} of ${total}`;
  };
  const dinner = meals.meals[mealKey(today, "dinner")];
  const lunch = meals.meals[mealKey(today, "lunch")];

  // Chores: everything due today, then one-off jobs still waiting (or ticked today).
  const finishedBefore = new Set(chores.completions.filter((k) => k.due_date < today).map((k) => k.chore_id));
  const choreRows = [
    ...chores.chores
      .filter((c) => c.kind === "scheduled" && isDueOn(c, today))
      .sort(
        (a, b) =>
          (a.due_time ?? "99").localeCompare(b.due_time ?? "99") || a.title.localeCompare(b.title),
      ),
    ...chores.chores
      .filter((c) => c.kind === "one_off" && !finishedBefore.has(c.id))
      .sort((a, b) => a.created_at.localeCompare(b.created_at)),
  ].map((chore) => ({ chore, done: chores.isTicked(chore.id, today) }));
  const doneCount = choreRows.filter((r) => r.done).length;

  // Bills: overdue or due within the week, and not just paid.
  const billsSoon = bills.bills
    .filter((b) => !paidToday(b, today) && !(b.repeat === "none" && b.paid))
    .filter((b) => {
      const tone = billStatus(b, today).tone;
      return tone === "overdue" || tone === "soon";
    })
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

  const errors = [
    ...initial.errors,
    events.error,
    meals.error,
    chores.error,
    bills.error,
  ].filter((e): e is string => !!e);
  const error = errors[0] ?? null;

  const saveEvent = async (input: EventInput, id?: string) => {
    await events.save(input, id);
    setSheet(null);
  };
  const deleteEvent = async (id: string) => {
    await events.remove(id);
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
  const todaysMarks = marksOn(today, special.specials);

  return (
    <div className={styles.layout}>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.columns}>
        <section className={`${styles.card} ${styles.plan}`} aria-labelledby="plan-title">
          <div className={styles.cardHead}>
            <h2 id="plan-title" className={styles.planTitle}>
              Today&apos;s plan
            </h2>
            <button
              type="button"
              className={styles.button}
              onClick={() => setSheet({ mode: "new", date: today })}
            >
              + Add event
            </button>
          </div>
          {todaysMarks.length > 0 && (
            <div className={styles.specials}>
              {todaysMarks.map((m) => (
                <SpecialCard key={m.key} mark={m} onEdit={(s) => setSheet({ mode: "special-edit", special: s })} />
              ))}
            </div>
          )}
          {todaysEvents.length === 0 ? (
            <p className={styles.empty}>{todaysMarks.length ? "No events today." : "Nothing on today."}</p>
          ) : (
            <ul className={styles.events}>
              {todaysEvents.map((e) => (
                <li key={e.id} className={styles.eventRow}>
                  <span className={styles.time}>{eventTimeLabel(e)}</span>
                  <button
                    type="button"
                    className={styles.event}
                    data-who={e.who}
                    onClick={() => setSheet({ mode: "edit", event: e })}
                    aria-label={`Edit ${e.title}, ${eventTimeLabel(e)}, ${whoLine(e)}`}
                  >
                    <span className={styles.eventTitle}>{e.title}</span>
                    <span className={styles.eventWho}>{whoLine(e)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className={styles.side}>
          <section className={`${styles.card} ${styles.dinner}`} aria-labelledby="dinner-title">
            <div className={styles.dinnerText}>
              <h2 id="dinner-title" className={styles.eyebrow}>
                Tonight&apos;s dinner
              </h2>
              <div className={dinner ? styles.dinnerName : styles.dinnerNone}>
                {dinner ? dinner.name : "Nothing planned yet"}
              </div>
              {lunch && <div className={styles.lunch}>Lunch · {lunch.name}</div>}
            </div>
            <Link href="/meals" className={styles.button}>
              Meal plan
            </Link>
          </section>

          <section className={`${styles.card} ${styles.chores}`} aria-labelledby="chores-title">
            <div className={styles.cardHeadBaseline}>
              <h2 id="chores-title" className={styles.sideTitle}>
                Chores today
              </h2>
              {choreRows.length > 0 && (
                <span className={styles.count}>
                  {doneCount} of {choreRows.length} done
                </span>
              )}
            </div>
            {choreRows.length === 0 ? (
              <p className={styles.emptySmall}>
                No chores today. <Link href="/chores">See all chores</Link>
              </p>
            ) : (
              <ul className={styles.choreList}>
                {choreRows.map(({ chore, done }) => (
                  <li key={chore.id} className={styles.chore} data-who={chore.who} data-done={done || undefined}>
                    <button
                      type="button"
                      className={styles.tick}
                      onClick={() => void chores.toggle(chore, today)}
                      aria-label={done ? `Untick ${chore.title}` : `Tick off ${chore.title}`}
                    >
                      <span className={styles.circle}>{done && <CheckIcon size={14} />}</span>
                    </button>
                    <span className={styles.choreTitle}>{chore.title}</span>
                    <span className={styles.who}>{WHO_LABEL[chore.who]}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={`${styles.card} ${styles.bills}`} aria-labelledby="bills-title">
            <div className={styles.cardHead}>
              <h2 id="bills-title" className={styles.sideTitle}>
                Bills due soon
              </h2>
              <Link href="/bills" className={styles.textLink}>
                All bills
              </Link>
            </div>
            {billsSoon.length === 0 ? (
              <p className={styles.emptySmall}>Nothing due this week.</p>
            ) : (
              <ul className={styles.billList}>
                {billsSoon.map((bill) => (
                  <li key={bill.id} className={styles.bill}>
                    <span className={styles.billName}>{bill.name}</span>
                    <span className={styles.billChip} data-tone={billStatus(bill, today).tone}>
                      {billChip(bill, today)}
                    </span>
                    <span className={styles.billAmount}>{formatMoney(bill.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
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
