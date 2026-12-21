import type { SupabaseClient } from "@supabase/supabase-js";

export type ShoppingItem = {
  id: string;
  name: string;
  done: boolean;
  done_at: string | null;
  source: "manual" | "quick" | "meal";
  created_at: string;
  updated_at: string;
};

export const SHOPPING_COLUMNS = "id,name,done,done_at,source,created_at,updated_at";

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
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as ShoppingItem[];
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
