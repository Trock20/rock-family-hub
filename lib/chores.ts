import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, formatDayMonthShort, formatTime, parseKey, todayKey, weekOf, type DateKey } from "./dates";
import type { WhoKey } from "./people";

export type ChoreKind = "scheduled" | "one_off";
export type Frequency = "daily" | "weekly" | "fortnightly";

export type Chore = {
  id: string;
  title: string;
  who: WhoKey;
  kind: ChoreKind;
  frequency: Frequency | null;
  /** ISO weekdays: 1 = Monday ... 7 = Sunday. */
  days_of_week: number[] | null;
  /**
   * Weekly/daily: the first day it counts from. Fortnightly: any day in an
   * "on" week (the app stores that week's Monday).
   */
  anchor_date: DateKey | null;
  due_time: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
};

export type ChoreCompletion = {
  id: string;
  chore_id: string;
  due_date: DateKey;
  completed_at: string;
};

export type ChoreInput = Pick<Chore, "title" | "who" | "kind" | "frequency" | "days_of_week" | "anchor_date" | "due_time">;

export const CHORE_COLUMNS =
  "id,title,who,kind,frequency,days_of_week,anchor_date,due_time,notes,active,created_at,updated_at";
export const COMPLETION_COLUMNS = "id,chore_id,due_date,completed_at";

export const MAX_CHORE_LENGTH = 120;

/** How far ahead the next occurrence can be (fortnightly = 14 days). */
export const LOOKAHEAD_DAYS = 14;

export const FREQUENCY_LABEL: Record<Frequency, string> = {
  daily: "Daily",
  weekly: "Weekly",
  fortnightly: "Fortnightly",
};

const DAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** 1 = Monday ... 7 = Sunday */
export function isoWeekday(key: DateKey): number {
  return ((parseKey(key).getUTCDay() + 6) % 7) + 1;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Is this scheduled chore due on this date? */
export function isDueOn(chore: Chore, key: DateKey): boolean {
  if (chore.kind !== "scheduled" || !chore.frequency) return false;
  if (chore.anchor_date) {
    const start = chore.frequency === "fortnightly" ? weekOf(chore.anchor_date) : chore.anchor_date;
    if (key < start) return false;
  }
  if (chore.frequency === "daily") return true;
  if (!(chore.days_of_week ?? []).includes(isoWeekday(key))) return false;
  if (chore.frequency === "weekly") return true;
  // Fortnightly: every other week, counted from the anchor's week.
  if (!chore.anchor_date) return true;
  const weeks = Math.round((parseKey(weekOf(key)).getTime() - parseKey(weekOf(chore.anchor_date)).getTime()) / WEEK_MS);
  return weeks % 2 === 0;
}

/** The first date on or after `from` that the chore is due, if any within the lookahead. */
export function nextDue(chore: Chore, from: DateKey): DateKey | null {
  for (let i = 0; i <= LOOKAHEAD_DAYS; i++) {
    const key = addDays(from, i);
    if (isDueOn(chore, key)) return key;
  }
  return null;
}

/** "Mon & Thu", "Saturday", "Mon, Wed & Fri", "Weekdays", "Every day" */
export function daysLabel(days: number[] | null): string {
  const sorted = [...new Set(days ?? [])].sort((a, b) => a - b);
  if (sorted.length === 0) return "";
  if (sorted.length === 7) return "Every day";
  if (sorted.join() === "1,2,3,4,5") return "Weekdays";
  if (sorted.join() === "6,7") return "Weekends";
  if (sorted.length === 1) return DAY_LONG[sorted[0] - 1];
  const names = sorted.map((d) => DAY_SHORT[d - 1]);
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

/** "Weekly · Mon & Thu", "Fortnightly · Monday · 7:00 pm", "Daily" */
export function scheduleLabel(chore: Chore): string {
  if (chore.kind !== "scheduled" || !chore.frequency) return "";
  const parts = [FREQUENCY_LABEL[chore.frequency]];
  if (chore.frequency !== "daily") {
    const days = daysLabel(chore.days_of_week);
    if (days) parts.push(days);
  }
  if (chore.due_time) parts.push(formatTime(chore.due_time));
  return parts.join(" · ");
}

/** "today", "tomorrow", "Sat", or "21 Dec" for a date relative to today. */
export function relativeDay(key: DateKey, today: DateKey): string {
  if (key === today) return "today";
  if (key === addDays(today, 1)) return "tomorrow";
  if (key === addDays(today, -1)) return "yesterday";
  const diff = Math.round((parseKey(key).getTime() - parseKey(today).getTime()) / 86_400_000);
  if (Math.abs(diff) < 7) return DAY_SHORT[isoWeekday(key) - 1];
  return formatDayMonthShort(key);
}

/** The Melbourne calendar date of a timestamp. */
export function dateOfTimestamp(iso: string): DateKey {
  return todayKey(new Date(iso));
}

export async function fetchChores(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("chores")
    .select(CHORE_COLUMNS)
    .eq("active", true)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as Chore[];
}

/**
 * Completions that matter today: scheduled occurrences from today through the
 * lookahead, plus any completion of a one-off chore (which hides it).
 */
export async function fetchCompletions(supabase: SupabaseClient, today: DateKey, oneOffIds: string[]) {
  const ahead = supabase
    .from("chore_completions")
    .select(COMPLETION_COLUMNS)
    .gte("due_date", today)
    .lte("due_date", addDays(today, LOOKAHEAD_DAYS));
  const oneOffs =
    oneOffIds.length > 0
      ? supabase.from("chore_completions").select(COMPLETION_COLUMNS).in("chore_id", oneOffIds)
      : null;
  const [a, b] = await Promise.all([ahead, oneOffs]);
  if (a.error) throw a.error;
  if (b?.error) throw b.error;
  const all = [...((a.data ?? []) as ChoreCompletion[]), ...((b?.data ?? []) as ChoreCompletion[])];
  return [...new Map(all.map((c) => [c.id, c])).values()];
}

export async function fetchChoreBoard(supabase: SupabaseClient, today: DateKey) {
  const chores = await fetchChores(supabase);
  const completions = await fetchCompletions(
    supabase,
    today,
    chores.filter((c) => c.kind === "one_off").map((c) => c.id),
  );
  return { chores, completions };
}
