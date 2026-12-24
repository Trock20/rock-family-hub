import { Suspense } from "react";
import TodaySkeleton from "@/components/today/TodaySkeleton";
import TodayView, { type TodayData } from "@/components/today/TodayView";
import { fetchBills } from "@/lib/bills";
import { fetchChoreBoard } from "@/lib/chores";
import { todayKey } from "@/lib/dates";
import { fetchEventsInRange } from "@/lib/events";
import { fetchMealsInRange } from "@/lib/meals";
import { fetchSpecialDates } from "@/lib/specialDates";
import { describeLoadError, requireHousehold } from "@/lib/supabase/server";

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayData />
    </Suspense>
  );
}

/** Loads everything for today on the server so the screen paints filled in. */
async function TodayData() {
  const supabase = await requireHousehold();
  const today = todayKey();

  // Each part loads on its own: one missing table doesn't blank the whole screen.
  const [events, meals, board, bills, specials] = await Promise.allSettled([
    fetchEventsInRange(supabase, today, today),
    fetchMealsInRange(supabase, today, today),
    fetchChoreBoard(supabase, today),
    fetchBills(supabase, today),
    fetchSpecialDates(supabase),
  ]);

  const errors: string[] = [];
  const pick = <T,>(result: PromiseSettledResult<T>, table: string, fallback: T): T => {
    if (result.status === "fulfilled") return result.value;
    errors.push(describeLoadError(result.reason, table));
    return fallback;
  };

  const data: TodayData = {
    today,
    events: pick(events, "events", []),
    meals: pick(meals, "meals", []),
    ...pick(board, "chores", { chores: [], completions: [] }),
    bills: pick(bills, "bills", []),
    // Optional: if the special_dates table isn't there yet, Today still works.
    specials: specials.status === "fulfilled" ? specials.value : [],
    errors,
  };
  return <TodayView initial={data} />;
}
