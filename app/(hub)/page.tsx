import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import MonthSkeleton from "@/components/month/MonthSkeleton";
import MonthView from "@/components/month/MonthView";
import { monthGrid, monthOf, todayKey } from "@/lib/dates";
import { fetchEventsInRange, type CalendarEvent } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";

export default function MonthPage() {
  return (
    <Suspense fallback={<MonthSkeleton />}>
      <MonthData />
    </Suspense>
  );
}

/** Loads this month's events on the server so the grid paints filled in. */
async function MonthData() {
  // Everything below reads the clock (today's date, and the session expiry check in
  // getClaims), so it must run at request time rather than in a prerender.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");

  const today = todayKey();
  const days = monthGrid(monthOf(today));

  let events: CalendarEvent[] = [];
  let error: string | null = null;
  try {
    events = await fetchEventsInRange(supabase, days[0], days[days.length - 1]);
  } catch (e) {
    error = describeLoadError(e);
  }

  return <MonthView initialToday={today} initialEvents={events} initialError={error} />;
}

function describeLoadError(e: unknown): string {
  const message = e && typeof e === "object" && "message" in e ? String(e.message) : "Unknown error";
  if (/relation .*events.* does not exist|Could not find the table/i.test(message)) {
    return "The events table doesn't exist yet. Run supabase/migrations/0001_init.sql in the Supabase SQL editor.";
  }
  return `Couldn't load events: ${message}`;
}
