import { io } from "next/cache";
import { redirect } from "next/navigation";
import { todayKey, type DateKey } from "./dates";
import { fetchEventsInRange, type CalendarEvent } from "./events";
import { createClient } from "./supabase/server";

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
  // Everything below reads the clock (today's date, and the session expiry check in
  // getClaims), so it must run at request time rather than in a prerender.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");

  const today = todayKey();
  const [from, to] = rangeFor(today);
  try {
    return { today, events: await fetchEventsInRange(supabase, from, to), error: null };
  } catch (e) {
    return { today, events: [], error: describeLoadError(e) };
  }
}

function describeLoadError(e: unknown): string {
  const message = e && typeof e === "object" && "message" in e ? String(e.message) : "Unknown error";
  if (/relation .*events.* does not exist|Could not find the table/i.test(message)) {
    return "The events table doesn't exist yet. Run supabase/migrations/0001_init.sql in the Supabase SQL editor.";
  }
  return `Couldn't load events: ${message}`;
}
