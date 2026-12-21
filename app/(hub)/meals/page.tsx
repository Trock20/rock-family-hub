import { Suspense } from "react";
import MealsSkeleton from "@/components/meals/MealsSkeleton";
import MealsView from "@/components/meals/MealsView";
import { addDays, todayKey, weekOf } from "@/lib/dates";
import { fetchMealsInRange, type Meal } from "@/lib/meals";
import { describeLoadError, requireHousehold } from "@/lib/supabase/server";

export default function MealsPage() {
  return (
    <Suspense fallback={<MealsSkeleton />}>
      <MealsData />
    </Suspense>
  );
}

/** Loads this week's dinners on the server so the plan paints filled in. */
async function MealsData() {
  const supabase = await requireHousehold();
  const today = todayKey();
  const monday = weekOf(today);
  let meals: Meal[] = [];
  let error: string | null = null;
  try {
    meals = await fetchMealsInRange(supabase, monday, addDays(monday, 6));
  } catch (e) {
    error = describeLoadError(e, "meals");
  }
  return <MealsView initialToday={today} initialMeals={meals} initialError={error} />;
}
