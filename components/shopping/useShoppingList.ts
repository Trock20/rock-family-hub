"use client";

import { useCallback, useMemo, useState } from "react";
import {
  fetchShoppingItems,
  itemKey,
  SHOPPING_COLUMNS,
  type ShoppingItem,
} from "@/lib/shopping";
import { createClient } from "@/lib/supabase/client";
import { applyRowChange, useLiveTable } from "@/lib/useLiveTable";

type ItemMap = Record<string, ShoppingItem>;

const byNewest = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);

/**
 * The shared shopping list, kept live across the iPad and phones. Ticks and
 * Clear show instantly and are rolled back if the save fails.
 */
export function useShoppingList(initialItems: ShoppingItem[], initialError: string | null) {
  const [supabase] = useState(createClient);
  const [items, setItems] = useState<ItemMap>(() => Object.fromEntries(initialItems.map((i) => [i.id, i])));
  const [error, setError] = useState<string | null>(initialError);

  /** Still to buy, newest first; and "Got it", most recently ticked first. */
  const { toBuy, got } = useMemo(() => {
    const all = Object.values(items);
    return {
      toBuy: all.filter((i) => !i.done).sort((a, b) => byNewest(a.created_at, b.created_at)),
      got: all.filter((i) => i.done).sort((a, b) => byNewest(a.done_at ?? "", b.done_at ?? "")),
    };
  }, [items]);

  const reload = useCallback(async () => {
    try {
      const rows = await fetchShoppingItems(supabase);
      setItems(Object.fromEntries(rows.map((i) => [i.id, i])));
      setError(null);
    } catch {
      setError("Couldn't refresh the list. Check the internet connection.");
    }
  }, [supabase]);

  useLiveTable<ShoppingItem>(supabase, "shopping_items", {
    onChange: (type, row) => setItems((prev) => applyRowChange(prev, type, row)),
    resync: () => void reload(),
  });

  /** Tick an item into "Got it", or put it back on the list. */
  const setDone = useCallback(
    async (item: ShoppingItem, done: boolean) => {
      const patch = { done, done_at: done ? new Date().toISOString() : null };
      setItems((prev) => ({ ...prev, [item.id]: { ...item, ...patch } }));
      const { error: saveError } = await supabase.from("shopping_items").update(patch).eq("id", item.id);
      if (saveError) {
        setItems((prev) => ({ ...prev, [item.id]: item }));
        setError(`Couldn't update "${item.name}". Try again.`);
      } else {
        setError(null);
      }
    },
    [supabase],
  );

  /**
   * Add an item, unless it's already there: an item still to buy is returned
   * as is, and one in "Got it" goes back on the list.
   */
  const add = useCallback(
    async (rawName: string, source: ShoppingItem["source"] = "manual"): Promise<ShoppingItem | null> => {
      const name = rawName.trim().replace(/\s+/g, " ");
      if (!name) return null;
      const key = itemKey(name);
      const existing = Object.values(items).find((i) => itemKey(i.name) === key);
      if (existing) {
        if (existing.done) await setDone(existing, false);
        return existing;
      }
      const { data, error: insertError } = await supabase
        .from("shopping_items")
        .insert({ name, source })
        .select(SHOPPING_COLUMNS)
        .single();
      if (insertError) {
        setError(`Couldn't add "${name}". Try again.`);
        throw new Error(insertError.message);
      }
      const saved = data as ShoppingItem;
      setItems((prev) => ({ ...prev, [saved.id]: saved }));
      setError(null);
      return saved;
    },
    [items, setDone, supabase],
  );

  /** Remove everything in "Got it". */
  const clearGot = useCallback(async () => {
    const ids = got.map((i) => i.id);
    if (ids.length === 0) return;
    setItems((prev) => {
      const next = { ...prev };
      for (const id of ids) delete next[id];
      return next;
    });
    const { error: deleteError } = await supabase.from("shopping_items").delete().in("id", ids);
    if (deleteError) {
      setError("Couldn't clear the ticked items. Try again.");
      void reload();
    }
  }, [got, reload, supabase]);

  return { toBuy, got, error, add, setDone, clearGot };
}
