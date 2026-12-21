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

/** One-tap staples on the Shopping screen. */
export const QUICK_ADD = ["Milk", "Bread", "Eggs", "Bananas", "Coffee", "Nappies", "Yoghurt", "Butter"];

export const MAX_ITEM_LENGTH = 120;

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
