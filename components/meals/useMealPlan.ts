"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DateKey } from "@/lib/dates";
import { deleteMeal, fetchMealsInRange, saveMeal, type Meal, type MealInput } from "@/lib/meals";
import { createClient } from "@/lib/supabase/client";
import { useLiveTable } from "@/lib/useLiveTable";

type MealsByDate = Record<DateKey, Meal>;

const byDate = (meals: Meal[]): MealsByDate => Object.fromEntries(meals.map((m) => [m.date, m]));

/**
 * The dinner plan for the visible week, kept live across devices. A meal and
 * its ingredients live in two tables, so any change to either re-fetches the
 * week (once, shortly after a burst of changes).
 */
export function useMealPlan({
  initialMeals,
  initialError,
  from,
  to,
}: {
  initialMeals: Meal[];
  initialError: string | null;
  from: DateKey;
  to: DateKey;
}) {
  const [supabase] = useState(createClient);
  const [meals, setMeals] = useState<MealsByDate>(() => byDate(initialMeals));
  const [error, setError] = useState<string | null>(initialError);

  const load = useCallback(
    async (rangeFrom: DateKey, rangeTo: DateKey) => {
      try {
        const rows = await fetchMealsInRange(supabase, rangeFrom, rangeTo);
        setMeals((prev) => {
          const next: MealsByDate = {};
          for (const [date, meal] of Object.entries(prev)) if (date < rangeFrom || date > rangeTo) next[date] = meal;
          return { ...next, ...byDate(rows) };
        });
        setError(null);
      } catch {
        setError("Couldn't refresh the meal plan. Check the internet connection.");
      }
    },
    [supabase],
  );

  // Saving one meal touches several rows; gather the burst into one re-fetch.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (pending.current) clearTimeout(pending.current);
  }, []);
  const refreshSoon = (rangeFrom: DateKey, rangeTo: DateKey) => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => void load(rangeFrom, rangeTo), 400);
  };

  useLiveTable(supabase, "meals", {
    onChange: () => refreshSoon(from, to),
    resync: () => void load(from, to),
  });
  useLiveTable(supabase, "meal_ingredients", {
    onChange: () => refreshSoon(from, to),
    resync: () => {}, // The meals feed above already resyncs the week.
  });

  const save = useCallback(
    async (date: DateKey, input: MealInput, id?: string) => {
      const saved = await saveMeal(supabase, date, input, id);
      setMeals((prev) => ({ ...prev, [saved.date]: saved }));
      setError(null);
      return saved;
    },
    [supabase],
  );

  const remove = useCallback(
    async (meal: Meal) => {
      await deleteMeal(supabase, meal.id);
      setMeals((prev) => {
        const next = { ...prev };
        delete next[meal.date];
        return next;
      });
    },
    [supabase],
  );

  return { supabase, meals, error, load, save, remove };
}
