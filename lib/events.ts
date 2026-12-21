import type { SupabaseClient } from "@supabase/supabase-js";
import type { DateKey } from "./dates";
import { formatTime } from "./dates";
import type { WhoKey } from "./people";

export type CalendarEvent = {
  id: string;
  title: string;
  date: DateKey;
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
  all_day: boolean;
  start_time: string | null;
  /** Not edited yet; cleared when an event becomes all-day. */
  end_time?: null;
  who: WhoKey;
};

export const EVENT_COLUMNS = "id,title,date,all_day,start_time,end_time,who,notes,created_at,updated_at";

/** All-day first, then by start time, then title. */
export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  if (a.all_day !== b.all_day) return a.all_day ? -1 : 1;
  const at = a.start_time ?? "";
  const bt = b.start_time ?? "";
  if (at !== bt) return at < bt ? -1 : 1;
  return a.title.localeCompare(b.title);
}

export function eventTimeLabel(event: Pick<CalendarEvent, "all_day" | "start_time">): string {
  if (event.all_day || !event.start_time) return "All day";
  return formatTime(event.start_time);
}

export async function fetchEventsInRange(supabase: SupabaseClient, from: DateKey, to: DateKey) {
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .gte("date", from)
    .lte("date", to)
    .order("date");
  if (error) throw error;
  return (data ?? []) as CalendarEvent[];
}
