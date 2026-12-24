import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildAlerts } from "./alerts";
import { billStatus, fetchBills, formatDueDate, formatMoney, paidToday, type Bill } from "./bills";
import { fetchChoreBoard, isDueOn } from "./chores";
import { addDays, formatLongDay, formatTime, melbourneNow, parseKey } from "./dates";
import { compareEvents, eventWhenLabel, fetchEventsInRange, occursOn } from "./events";
import { fetchMealsInRange, mealKey } from "./meals";
import { WHO_COLOUR, WHO_LABEL } from "./people";
import { fetchSpecialDates, marksOn, type SpecialDate } from "./specialDates";

/**
 * Today at a glance for the Scriptable widget (GET /api/summary).
 *
 * This is a contract: the widget depends only on this shape, not on the
 * database. Add fields freely; to change or remove one, bump `version` and
 * keep the old shape working until the widget is updated.
 */
export type SummaryV1 = {
  version: 1;
  /** When this was made, ISO 8601. */
  generatedAt: string;
  /** "10:42 am", Melbourne time: for an "Updated" label. */
  updatedAt: string;
  date: {
    /** "2026-12-22" */
    key: string;
    /** "Tuesday 22 December" */
    long: string;
    /** "Tue 22 Dec" */
    short: string;
  };
  events: {
    items: SummaryEvent[];
    /** How many more weren't included. */
    more: number;
    /** The next event that hasn't started yet, if any (all-day events don't count). */
    next: SummaryEvent | null;
  };
  meals: { lunch: string | null; dinner: string | null };
  chores: {
    done: number;
    total: number;
    /** Still to do today, timed ones first. */
    left: { title: string; who: string; colour: string; time: string | null }[];
    more: number;
  };
  bills: {
    overdue: number;
    dueSoon: number;
    items: { name: string; amount: string; label: string; tone: "overdue" | "soon" }[];
    more: number;
  };
  /** Birthdays, anniversaries, other special dates and public holidays today. */
  special: { icon: string; text: string; kind: "birthday" | "anniversary" | "other" | "holiday" }[];
  alerts: { text: string; tone: "danger" | "warn" | "person" | "special"; colour: string }[];
  /** Parts that couldn't be loaded this time (the rest is still accurate). */
  missing: ("events" | "meals" | "chores" | "bills" | "special")[];
};

type SummaryEvent = {
  time: string;
  title: string;
  who: string;
  colour: string;
  /** Already started (timed events only). */
  started: boolean;
};

const LIMIT = { events: 6, chores: 6, bills: 4, alerts: 5 };
const DANGER = "#B42318";
const WARN = "#D98A06";
const SPECIAL = "#6B6158";

const shortDate = new Intl.DateTimeFormat("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export async function buildSummary(supabase: SupabaseClient, now: Date): Promise<SummaryV1> {
  const clock = melbourneNow(now);
  const today = clock.key;
  const nowMinutes = clock.hour * 60 + clock.minute;

  const [eventsResult, mealsResult, boardResult, billsResult, specialResult] = await Promise.allSettled([
    fetchEventsInRange(supabase, today, today),
    fetchMealsInRange(supabase, today, today),
    fetchChoreBoard(supabase, today),
    fetchBills(supabase, today),
    fetchSpecialDates(supabase),
  ]);
  const missing: SummaryV1["missing"] = [];
  const value = <T,>(r: PromiseSettledResult<T>, part: SummaryV1["missing"][number], fallback: T): T => {
    if (r.status === "fulfilled") return r.value;
    missing.push(part);
    return fallback;
  };
  const events = value(eventsResult, "events", []);
  const meals = value(mealsResult, "meals", []);
  const { chores, completions } = value(boardResult, "chores", { chores: [], completions: [] });
  const bills = value(billsResult, "bills", [] as Bill[]);
  const specials = value(specialResult, "special", [] as SpecialDate[]);

  // Events, in the same order as the app (all-day first, then by time).
  const todays = events.filter((e) => occursOn(e, today)).sort(compareEvents);
  const toEvent = (e: (typeof todays)[number]): SummaryEvent => ({
    time: eventWhenLabel(e, today), // "3:00 pm", "All day", or "Day 3 of 7" for a holiday
    title: e.title,
    who: WHO_LABEL[e.who],
    colour: WHO_COLOUR[e.who],
    started: !e.all_day && !!e.start_time && minutesOf(e.start_time) <= nowMinutes,
  });
  const next = todays.find((e) => !e.all_day && e.start_time && minutesOf(e.start_time) > nowMinutes);

  // Meals.
  const byKey = new Map(meals.map((m) => [mealKey(m.date, m.slot), m]));

  // Chores: due today, plus one-off jobs still waiting (same as the Today screen).
  const tickedToday = new Set(completions.filter((c) => c.due_date === today).map((c) => c.chore_id));
  const finishedBefore = new Set(completions.filter((c) => c.due_date < today).map((c) => c.chore_id));
  const choresToday = [
    ...chores.filter((c) => c.kind === "scheduled" && isDueOn(c, today)),
    ...chores.filter((c) => c.kind === "one_off" && !finishedBefore.has(c.id)),
  ];
  const left = choresToday
    .filter((c) => !tickedToday.has(c.id))
    .sort((a, b) => (a.due_time ?? "99").localeCompare(b.due_time ?? "99") || a.title.localeCompare(b.title));

  // Bills: overdue or due within the week, not just paid (same as the Today screen).
  const soon = bills
    .filter((b) => !paidToday(b, today) && !(b.repeat === "none" && b.paid))
    .map((b) => ({ bill: b, tone: billStatus(b, today).tone }))
    .filter((x): x is { bill: Bill; tone: "overdue" | "soon" } => x.tone === "overdue" || x.tone === "soon")
    .sort((a, b) => a.bill.due_date.localeCompare(b.bill.due_date));
  const billLabel = (b: Bill) =>
    b.due_date < today
      ? "Overdue"
      : b.due_date === today
        ? "Today"
        : b.due_date === addDays(today, 1)
          ? "Tomorrow"
          : formatDueDate(b.due_date);

  // Alerts: the same list as the banner in the app.
  const alerts = buildAlerts({ today, nowMinutes, events, chores, completions, bills, specials }).map((a) => {
    if (a.tone === "special") return { text: a.text, tone: "special" as const, colour: SPECIAL };
    if (a.tone === "danger") return { text: a.text, tone: "danger" as const, colour: DANGER };
    if (a.tone === "warn") return { text: a.text, tone: "warn" as const, colour: WARN };
    return { text: a.text, tone: "person" as const, colour: WHO_COLOUR[a.tone] };
  });

  return {
    version: 1,
    generatedAt: now.toISOString(),
    updatedAt: formatTime(`${clock.hour}:${String(clock.minute).padStart(2, "0")}`),
    date: {
      key: today,
      long: formatLongDay(today),
      short: shortDate.format(parseKey(today)).replace(",", ""),
    },
    events: {
      items: todays.slice(0, LIMIT.events).map(toEvent),
      more: Math.max(0, todays.length - LIMIT.events),
      next: next ? toEvent(next) : null,
    },
    meals: {
      lunch: byKey.get(mealKey(today, "lunch"))?.name ?? null,
      dinner: byKey.get(mealKey(today, "dinner"))?.name ?? null,
    },
    chores: {
      done: choresToday.length - left.length,
      total: choresToday.length,
      left: left.slice(0, LIMIT.chores).map((c) => ({
        title: c.title,
        who: WHO_LABEL[c.who],
        colour: WHO_COLOUR[c.who],
        time: c.due_time ? formatTime(c.due_time) : null,
      })),
      more: Math.max(0, left.length - LIMIT.chores),
    },
    bills: {
      overdue: soon.filter((x) => x.tone === "overdue").length,
      dueSoon: soon.filter((x) => x.tone === "soon").length,
      items: soon.slice(0, LIMIT.bills).map(({ bill, tone }) => ({
        name: bill.name,
        amount: formatMoney(bill.amount),
        label: billLabel(bill),
        tone,
      })),
      more: Math.max(0, soon.length - LIMIT.bills),
    },
    special: marksOn(today, specials).map((m) => ({ icon: m.icon, text: m.text, kind: m.kind })),
    alerts: alerts.slice(0, LIMIT.alerts),
    missing,
  };
}
