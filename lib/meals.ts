import type { SupabaseClient } from "@supabase/supabase-js";
import type { DateKey } from "./dates";

export type MealIngredient = {
  id: string;
  meal_id: string;
  name: string;
  position: number;
};

export type MealSlot = "lunch" | "dinner";

/** Lunch first: the order meals show in on a day card. */
export const MEAL_SLOTS: MealSlot[] = ["lunch", "dinner"];

export const SLOT_LABEL: Record<MealSlot, string> = { lunch: "Lunch", dinner: "Dinner" };

/** Where a meal sits in the plan: one lunch and one dinner per day. */
export const mealKey = (date: DateKey, slot: MealSlot) => `${date}|${slot}`;

/** A day's lunch or dinner, with its (optional) ingredients in order. */
export type Meal = {
  id: string;
  date: DateKey;
  slot: MealSlot;
  name: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  ingredients: MealIngredient[];
};

export type MealInput = {
  name: string;
  notes: string | null;
  ingredients: string[];
};

export const MAX_MEAL_LENGTH = 120;
export const MAX_INGREDIENT_LENGTH = 120;

const MEAL_SELECT = "id,date,slot,name,notes,created_at,updated_at,meal_ingredients(id,meal_id,name,position)";

type MealRow = Omit<Meal, "ingredients"> & { meal_ingredients: MealIngredient[] | null };

function toMeal({ meal_ingredients, ...meal }: MealRow): Meal {
  return {
    ...meal,
    ingredients: [...(meal_ingredients ?? [])].sort((a, b) => a.position - b.position),
  };
}

export async function fetchMealsInRange(supabase: SupabaseClient, from: DateKey, to: DateKey) {
  const { data, error } = await supabase
    .from("meals")
    .select(MEAL_SELECT)
    .gte("date", from)
    .lte("date", to)
    .order("date");
  if (error) throw error;
  return ((data ?? []) as MealRow[]).map(toMeal);
}

/** Thrown when another device planned that day's lunch or dinner first. */
export class MealTakenError extends Error {}

/**
 * Create or update a day's lunch or dinner and replace its ingredient list.
 * Resolves with the saved meal as stored.
 */
export async function saveMeal(
  supabase: SupabaseClient,
  date: DateKey,
  slot: MealSlot,
  input: MealInput,
  id?: string,
): Promise<Meal> {
  let mealId = id;
  if (mealId) {
    const { error } = await supabase.from("meals").update({ name: input.name, notes: input.notes }).eq("id", mealId);
    if (error) throw new Error(error.message);
    const { error: clearError } = await supabase.from("meal_ingredients").delete().eq("meal_id", mealId);
    if (clearError) throw new Error(clearError.message);
  } else {
    const { data, error } = await supabase
      .from("meals")
      .insert({ date, slot, name: input.name, notes: input.notes })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") throw new MealTakenError(`That day's ${slot} is already planned.`);
      throw new Error(error.message);
    }
    mealId = (data as { id: string }).id;
  }

  if (input.ingredients.length > 0) {
    const { error } = await supabase
      .from("meal_ingredients")
      .insert(input.ingredients.map((name, i) => ({ meal_id: mealId, name, position: i + 1 })));
    if (error) throw new Error(error.message);
  }

  const { data, error } = await supabase.from("meals").select(MEAL_SELECT).eq("id", mealId).single();
  if (error) throw new Error(error.message);
  return toMeal(data as MealRow);
}

export async function deleteMeal(supabase: SupabaseClient, id: string) {
  // Ingredients go with it (on delete cascade).
  const { error } = await supabase.from("meals").delete().eq("id", id);
  if (error) throw new Error(error.message);
}
