import { todayKey, type DateKey } from "./dates";
import { fetchEventsInRange, type CalendarEvent } from "./events";
import { fetchSpecialDates, type SpecialDate } from "./specialDates";
import { describeLoadError, requireHousehold } from "./supabase/server";

/**
 * Server-side first load for a calendar screen: checks the session, works out
 * today in Melbourne, and fetches the events for the range the screen opens on
 * plus the special dates. Call it inside a <Suspense> boundary.
 */
export async function loadInitialEvents(rangeFor: (today: DateKey) => [DateKey, DateKey]): Promise<{
  today: DateKey;
  events: CalendarEvent[];
  specials: SpecialDate[];
  error: string | null;
}> {
  const supabase = await requireHousehold();
  const today = todayKey();
  const [from, to] = rangeFor(today);
  const [events, specials] = await Promise.allSettled([
    fetchEventsInRange(supabase, from, to),
    fetchSpecialDates(supabase),
  ]);
  return {
    today,
    events: events.status === "fulfilled" ? events.value : [],
    // Special dates are optional: if their table isn't there yet, the calendar still works.
    specials: specials.status === "fulfilled" ? specials.value : [],
    error: events.status === "rejected" ? describeLoadError(events.reason, "events") : null,
  };
}
