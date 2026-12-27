import type { SupabaseClient } from "@supabase/supabase-js";
import { positionOnTop } from "./order";

export type ShoppingItem = {
  id: string;
  name: string;
  done: boolean;
  done_at: string | null;
  source: "manual" | "quick" | "meal";
  /** Manual order on the list, lowest first (migration 0009). */
  position: number;
  created_at: string;
  updated_at: string;
};

export const SHOPPING_COLUMNS = "id,name,done,done_at,source,position,created_at,updated_at";

/** A saved one-tap chip on the Shopping screen. */
export type QuickOption = {
  id: string;
  name: string;
  position: number;
  created_at: string;
};

export const QUICK_COLUMNS = "id,name,position,created_at";

/** Shown until the quick_add_items table exists (migration 0003). */
export const DEFAULT_QUICK_ADD = ["Milk", "Bread", "Eggs", "Bananas", "Coffee", "Nappies", "Yoghurt", "Butter"];

export const MAX_ITEM_LENGTH = 120;
export const MAX_OPTION_LENGTH = 60;

/** For matching duplicates: "  milk " and "Milk" are the same item. */
export function itemKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("en-AU");
}

export async function fetchShoppingItems(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("shopping_items")
    .select(SHOPPING_COLUMNS)
    .order("position")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return ((data ?? []) as ShoppingItem[]).map((i) => ({ ...i, position: Number(i.position) }));
}

/**
 * Put several items on the shopping list at once (e.g. a meal's ingredients).
 * Anything already to buy is left alone; anything in "Got it" goes back on.
 * New ones go on top, in the order given.
 */
export async function addItemsToShopping(
  supabase: SupabaseClient,
  names: string[],
  source: ShoppingItem["source"],
): Promise<{ added: number; alreadyOn: number }> {
  const wanted = new Map<string, string>();
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (name && !wanted.has(itemKey(name))) wanted.set(itemKey(name), name);
  }
  if (wanted.size === 0) return { added: 0, alreadyOn: 0 };

  const { data, error } = await supabase.from("shopping_items").select("id,name,done,position");
  if (error) throw new Error(error.message);
  const existing = new Map((data ?? []).map((i) => [itemKey(i.name), i as Pick<ShoppingItem, "id" | "done">]));

  const toInsert: { name: string; source: ShoppingItem["source"]; position?: number }[] = [];
  const toRestore: string[] = [];
  let alreadyOn = 0;
  for (const [key, name] of wanted) {
    const found = existing.get(key);
    if (!found) toInsert.push({ name, source });
    else if (found.done) toRestore.push(found.id);
    else alreadyOn++;
  }

  if (toInsert.length > 0) {
    // On top, keeping their order: the first one highest.
    const top = positionOnTop((data ?? []).map((i) => Number(i.position)));
    toInsert.forEach((row, i) => (row.position = top - (toInsert.length - 1 - i)));
    const { error: insertError } = await supabase.from("shopping_items").insert(toInsert);
    if (insertError) throw new Error(insertError.message);
  }
  if (toRestore.length > 0) {
    const { error: restoreError } = await supabase
      .from("shopping_items")
      .update({ done: false, done_at: null })
      .in("id", toRestore);
    if (restoreError) throw new Error(restoreError.message);
  }
  return { added: toInsert.length + toRestore.length, alreadyOn };
}

export async function fetchQuickOptions(supabase: SupabaseClient) {
  const { data, error } = await supabase
    .from("quick_add_items")
    .select(QUICK_COLUMNS)
    .order("position")
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as QuickOption[];
}

/** Chips in display order. */
export function compareOptions(a: QuickOption, b: QuickOption): number {
  return a.position - b.position || (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0);
}
