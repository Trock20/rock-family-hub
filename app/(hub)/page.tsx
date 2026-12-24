import { Suspense } from "react";
import MonthSkeleton from "@/components/month/MonthSkeleton";
import MonthView from "@/components/month/MonthView";
import { monthGrid, monthOf } from "@/lib/dates";
import { loadInitialEvents } from "@/lib/events-server";

export default function MonthPage() {
  return (
    <Suspense fallback={<MonthSkeleton />}>
      <MonthData />
    </Suspense>
  );
}

/** Loads this month's events on the server so the grid paints filled in. */
async function MonthData() {
  const { today, events, specials, error } = await loadInitialEvents((today) => {
    const days = monthGrid(monthOf(today));
    return [days[0], days[days.length - 1]];
  });
  return <MonthView initialToday={today} initialEvents={events} initialSpecials={specials} initialError={error} />;
}
