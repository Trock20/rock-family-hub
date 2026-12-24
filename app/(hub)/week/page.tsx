import { Suspense } from "react";
import WeekSkeleton from "@/components/week/WeekSkeleton";
import WeekView from "@/components/week/WeekView";
import { addDays, weekOf } from "@/lib/dates";
import { loadInitialEvents } from "@/lib/events-server";

export default function WeekPage() {
  return (
    <Suspense fallback={<WeekSkeleton />}>
      <WeekData />
    </Suspense>
  );
}

/** Loads this week's events on the server so the columns paint filled in. */
async function WeekData() {
  const { today, events, specials, error } = await loadInitialEvents((today) => {
    const monday = weekOf(today);
    return [monday, addDays(monday, 6)];
  });
  return <WeekView initialToday={today} initialEvents={events} initialSpecials={specials} initialError={error} />;
}
