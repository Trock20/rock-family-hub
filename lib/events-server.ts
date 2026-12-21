import { todayKey, type DateKey } from "./dates";
import { fetchEventsInRange, type CalendarEvent } from "./events";
import { describeLoadError, requireHousehold } from "./supabase/server";

/**
 * Server-side first load for a calendar screen: checks the session, works out
 * today in Melbourne, and fetches the events for the range the screen opens on.
 * Call it inside a <Suspense> boundary.
 */
export async function loadInitialEvents(rangeFor: (today: DateKey) => [DateKey, DateKey]): Promise<{
  today: DateKey;
  events: CalendarEvent[];
  error: string | null;
}> {
  const supabase = await requireHousehold();
  const today = todayKey();
  const [from, to] = rangeFor(today);
  try {
    return { today, events: await fetchEventsInRange(supabase, from, to), error: null };
  } catch (e) {
    return { today, events: [], error: describeLoadError(e, "events") };
  }
}
