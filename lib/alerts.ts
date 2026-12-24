import type { SupabaseClient } from "@supabase/supabase-js";
import { isDueOn, type Chore, type ChoreCompletion } from "./chores";
import { addDays, formatTime, formatWeekdayDayMonth, type DateKey } from "./dates";
import type { CalendarEvent } from "./events";
import type { WhoKey } from "./people";
import { SPECIAL_ICON, SPECIAL_REMIND_DAYS, specialsInDays, specialText, type SpecialDate } from "./specialDates";

/** A bill as the alerts need it (the Bills screen has the full shape). */
export type BillDue = {
  id: string;
  name: string;
  due_date: DateKey;
  repeat: string;
  paid: boolean;
};

/** A person's colour, amber (due soon), red (overdue) or neutral (special dates). */
export type AlertTone = WhoKey | "warn" | "danger" | "special";

export type Alert = {
  /** Stable per item and day, so a dismissal lasts until tomorrow. */
  id: string;
  text: string;
  tone: AlertTone;
  href: string;
};

/** Events this close to starting get an alert. */
const EVENT_SOON_MINUTES = 60;

const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/**
 * What needs attention right now, most urgent first:
 * overdue bills, events starting within the hour, birthdays/anniversaries
 * today, today's chores (including one-off jobs still waiting), bills due
 * soon, then birthdays/anniversaries a week away.
 */
export function buildAlerts({
  today,
  nowMinutes,
  events,
  chores,
  completions,
  bills,
  specials = [],
}: {
  today: DateKey;
  nowMinutes: number;
  events: CalendarEvent[];
  chores: Chore[];
  completions: ChoreCompletion[];
  bills: BillDue[];
  specials?: SpecialDate[];
}): Alert[] {
  const alerts: Alert[] = [];
  const outstanding = bills.filter((b) => !b.paid);

  for (const bill of outstanding.filter((b) => b.due_date < today)) {
    alerts.push({ id: `bill:${bill.id}:${today}`, text: `${bill.name} is overdue`, tone: "danger", href: "/bills" });
  }

  for (const event of events) {
    if (event.date !== today || event.all_day || !event.start_time) continue;
    const until = minutesOf(event.start_time) - nowMinutes;
    if (until >= 0 && until <= EVENT_SOON_MINUTES) {
      alerts.push({
        id: `event:${event.id}:${today}`,
        text: `${event.title} at ${formatTime(event.start_time)}`,
        tone: event.who,
        href: "/",
      });
    }
  }

  // Special dates on the day (public holidays don't get reminders).
  const year = Number(today.slice(0, 4));
  for (const { special } of specialsInDays(specials, today, 0)) {
    alerts.push({
      id: `special:${special.id}:0:${today}`,
      text: `${SPECIAL_ICON[special.kind]} Today: ${specialText(special, year)}`,
      tone: "special",
      href: "/",
    });
  }

  const ticked = new Set(completions.filter((c) => c.due_date === today).map((c) => c.chore_id));
  const choresToday = chores.filter((c) => c.kind === "scheduled" && isDueOn(c, today) && !ticked.has(c.id));
  const timed = choresToday
    .filter((c) => c.due_time)
    .sort((a, b) => (a.due_time ?? "").localeCompare(b.due_time ?? ""));
  for (const chore of timed) {
    const time = chore.due_time as string;
    const when = minutesOf(time) >= 17 * 60 ? `tonight ${formatTime(time)}` : formatTime(time);
    alerts.push({ id: `chore:${chore.id}:${today}`, text: `${chore.title} · ${when}`, tone: chore.who, href: "/chores" });
  }
  // Untimed chores due today, plus one-off jobs not yet ticked (any tick at all
  // means it's done: ticked today it's crossed out, earlier it has dropped off).
  const everTicked = new Set(completions.map((c) => c.chore_id));
  const oneOffs = chores.filter((c) => c.kind === "one_off" && !everTicked.has(c.id));
  const untimed = [...choresToday.filter((c) => !c.due_time), ...oneOffs];
  if (untimed.length === 1) {
    const [chore] = untimed;
    // A one-off job has no due day, so it isn't "today".
    const text = chore.kind === "one_off" ? `To do: ${chore.title}` : `${chore.title} today`;
    alerts.push({ id: `chore:${chore.id}:${today}`, text, tone: chore.who, href: "/chores" });
  } else if (untimed.length > 1) {
    alerts.push({
      // Changes as chores are ticked, so a dismissed count comes back if more appear.
      id: `chores:${untimed.map((c) => c.id).sort().join(",")}:${today}`,
      text: `${untimed.length} chores to do today`,
      tone: "family",
      href: "/chores",
    });
  }

  const tomorrow = addDays(today, 1);
  for (const bill of outstanding.filter((b) => b.due_date === today || b.due_date === tomorrow)) {
    alerts.push({
      id: `bill:${bill.id}:${today}`,
      text: `${bill.name} due ${bill.due_date === today ? "today" : "tomorrow"}`,
      tone: "warn",
      href: "/bills",
    });
  }

  // A week's notice for birthdays, anniversaries and other special dates.
  for (const { special, date } of specialsInDays(specials, today, SPECIAL_REMIND_DAYS)) {
    alerts.push({
      id: `special:${special.id}:${SPECIAL_REMIND_DAYS}:${today}`,
      text: `${SPECIAL_ICON[special.kind]} ${formatWeekdayDayMonth(date)}: ${specialText(special, Number(date.slice(0, 4)))}`,
      tone: "special",
      href: "/",
    });
  }

  return alerts;
}

/** Unpaid bills due by tomorrow (including overdue ones). */
export async function fetchBillsDue(supabase: SupabaseClient, today: DateKey) {
  const { data, error } = await supabase
    .from("bills")
    .select("id,name,due_date,repeat,paid")
    .eq("paid", false)
    .lte("due_date", addDays(today, 1))
    .order("due_date");
  if (error) throw error;
  return (data ?? []) as BillDue[];
}
