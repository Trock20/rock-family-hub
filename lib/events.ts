import type { SupabaseClient } from "@supabase/supabase-js";
import type { DateKey } from "./dates";
import { addDays, formatTime, parseKey } from "./dates";
import type { WhoKey } from "./people";

export type CalendarEvent = {
  id: string;
  title: string;
  /** First (or only) day. */
  date: DateKey;
  /** Last day of a multi-day all-day event; null for a single day. */
  end_date: DateKey | null;
  all_day: boolean;
  start_time: string | null;
  end_time: string | null;
  who: WhoKey;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type EventInput = {
  title: string;
  date: DateKey;
  /** Set for a multi-day all-day event; null clears it. */
  end_date: DateKey | null;
  all_day: boolean;
  start_time: string | null;
  /** Not edited yet; cleared when an event becomes all-day. */
  end_time?: null;
  who: WhoKey;
};

export const EVENT_COLUMNS =
  "id,title,date,end_date,all_day,start_time,end_time,who,notes,created_at,updated_at";

/** The longest span drawn day by day (a safety net against a mistyped year). */
const MAX_SPAN_DAYS = 92;

/** Last day an event covers. */
export function eventEnd(event: Pick<CalendarEvent, "date" | "end_date">): DateKey {
  return event.end_date && event.end_date > event.date ? event.end_date : event.date;
}

/** An all-day event that runs over more than one day. */
export function isMultiDay(event: Pick<CalendarEvent, "date" | "end_date" | "all_day">): boolean {
  return event.all_day && eventEnd(event) > event.date;
}

/** Does the event cover this day? */
export function occursOn(event: Pick<CalendarEvent, "date" | "end_date">, key: DateKey): boolean {
  return event.date <= key && key <= eventEnd(event);
}

/** Does the event touch any day from `from` to `to`? */
export function overlaps(event: Pick<CalendarEvent, "date" | "end_date">, from: DateKey, to: DateKey): boolean {
  return event.date <= to && eventEnd(event) >= from;
}

/** Every day an event covers (capped for safety). */
export function eventDays(event: Pick<CalendarEvent, "date" | "end_date">): DateKey[] {
  const days: DateKey[] = [];
  const end = eventEnd(event);
  for (let key = event.date; key <= end && days.length < MAX_SPAN_DAYS; key = addDays(key, 1)) days.push(key);
  return days;
}

/** { day: 3, total: 7 } for the third day of a week-long event. */
export function dayOfSpan(event: Pick<CalendarEvent, "date" | "end_date">, key: DateKey) {
  const ms = 86_400_000;
  const day = Math.round((parseKey(key).getTime() - parseKey(event.date).getTime()) / ms) + 1;
  const total = Math.round((parseKey(eventEnd(event)).getTime() - parseKey(event.date).getTime()) / ms) + 1;
  return { day, total };
}

/**
 * Order within a day: multi-day spans first (earliest start, then longest),
 * then other all-day events, then by start time, then title.
 */
export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  if (a.all_day !== b.all_day) return a.all_day ? -1 : 1;
  const am = isMultiDay(a);
  const bm = isMultiDay(b);
  if (am !== bm) return am ? -1 : 1;
  if (am && bm) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    const ae = eventEnd(a);
    const be = eventEnd(b);
    if (ae !== be) return ae > be ? -1 : 1;
  }
  const at = a.start_time ?? "";
  const bt = b.start_time ?? "";
  if (at !== bt) return at < bt ? -1 : 1;
  return a.title.localeCompare(b.title);
}

export function eventTimeLabel(event: Pick<CalendarEvent, "all_day" | "start_time">): string {
  if (event.all_day || !event.start_time) return "All day";
  return formatTime(event.start_time);
}

/** Like eventTimeLabel, but a multi-day event says where this day falls: "Day 2 of 5". */
export function eventWhenLabel(
  event: Pick<CalendarEvent, "all_day" | "start_time" | "date" | "end_date">,
  key: DateKey,
): string {
  if (!isMultiDay(event)) return eventTimeLabel(event);
  const { day, total } = dayOfSpan(event, key);
  return `Day ${day} of ${total}`;
}

/** Events that touch any day from `from` to `to`, including holidays that started earlier. */
export async function fetchEventsInRange(supabase: SupabaseClient, from: DateKey, to: DateKey) {
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .lte("date", to)
    .or(`end_date.gte.${from},and(end_date.is.null,date.gte.${from})`)
    .order("date");
  if (error) throw error;
  return (data ?? []) as CalendarEvent[];
}
