"use client";

import { useCallback, useMemo, useState } from "react";
import {
  compareOptions,
  DEFAULT_QUICK_ADD,
  fetchQuickOptions,
  itemKey,
  QUICK_COLUMNS,
  type QuickOption,
} from "@/lib/shopping";
import { planMove } from "@/lib/order";
import { createClient } from "@/lib/supabase/client";
import { applyRowChange, useLiveTable } from "@/lib/useLiveTable";

type OptionMap = Record<string, QuickOption>;

const FALLBACK: QuickOption[] = DEFAULT_QUICK_ADD.map((name, i) => ({
  id: `default-${i}`,
  name,
  position: i + 1,
  created_at: "",
}));

const toMap = (list: QuickOption[]): OptionMap => Object.fromEntries(list.map((o) => [o.id, o]));

/**
 * The saved quick-add chips, shared and live across devices.
 * `initialOptions` is null when the table doesn't exist yet (migration 0003
 * not run): the default staples show, read-only, until it does.
 */
export function useQuickOptions(initialOptions: QuickOption[] | null) {
  const [supabase] = useState(createClient);
  const [saved, setSaved] = useState(initialOptions !== null);
  const [options, setOptions] = useState<OptionMap>(() => toMap(initialOptions ?? FALLBACK));
  const [error, setError] = useState<string | null>(null);

  const list = useMemo(() => Object.values(options).sort(compareOptions), [options]);

  const reload = useCallback(async () => {
    try {
      const rows = await fetchQuickOptions(supabase);
      setOptions(toMap(rows));
      setSaved(true);
      setError(null);
    } catch {
      // Table missing (keep the defaults) or offline (keep what's showing).
    }
  }, [supabase]);

  useLiveTable<QuickOption>(supabase, "quick_add_items", {
    onChange: (type, row) => setOptions((prev) => applyRowChange(prev, type, row)),
    resync: () => void reload(),
  });

  /** Save a new chip. Resolves with the chip, or the existing one if it's already there. */
  const addOption = useCallback(
    async (rawName: string): Promise<QuickOption | null> => {
      const name = rawName.trim().replace(/\s+/g, " ");
      if (!name || !saved) return null;
      const existing = list.find((o) => itemKey(o.name) === itemKey(name));
      if (existing) return existing;

      const position = list.reduce((max, o) => Math.max(max, o.position), 0) + 1;
      const { data, error: insertError } = await supabase
        .from("quick_add_items")
        .insert({ name, position })
        .select(QUICK_COLUMNS)
        .single();
      if (insertError) {
        if (insertError.code === "23505") {
          // Added on another device a moment ago.
          await reload();
          return null;
        }
        setError(`Couldn't save "${name}". Try again.`);
        throw new Error(insertError.message);
      }
      const option = data as QuickOption;
      setOptions((prev) => ({ ...prev, [option.id]: option }));
      setError(null);
      return option;
    },
    [list, reload, saved, supabase],
  );

  /** Remove a chip (the shopping list itself is untouched). */
  const removeOption = useCallback(
    async (option: QuickOption) => {
      if (!saved) return;
      setOptions((prev) => applyRowChange<QuickOption>(prev, "DELETE", { id: option.id }));
      const { error: deleteError } = await supabase.from("quick_add_items").delete().eq("id", option.id);
      if (deleteError) {
        setOptions((prev) => ({ ...prev, [option.id]: option }));
        setError(`Couldn't remove "${option.name}". Try again.`);
      } else {
        setError(null);
      }
    },
    [saved, supabase],
  );

  /** Drag-and-drop in Edit mode: move a chip to where another chip was. */
  const moveOption = useCallback(
    async (activeId: string, overId: string) => {
      if (!saved) return;
      const plan = planMove(list, activeId, overId);
      if (!plan) return;
      const changes = plan.kind === "one" ? { [plan.id]: plan.position } : plan.positions;
      const before = options;
      setOptions((prev) => {
        const next = { ...prev };
        for (const [id, position] of Object.entries(changes)) if (next[id]) next[id] = { ...next[id], position };
        return next;
      });
      const results = await Promise.all(
        Object.entries(changes).map(([id, position]) =>
          supabase.from("quick_add_items").update({ position }).eq("id", id),
        ),
      );
      if (results.some((r) => r.error)) {
        setOptions(before);
        setError("Couldn't save the new order. Try again.");
      } else {
        setError(null);
      }
    },
    [list, options, saved, supabase],
  );

  return { options: list, saved, error, addOption, removeOption, moveOption };
}
