"use client";

import { useCallback, useMemo, useState } from "react";
import { fetchSpecialDates, SPECIAL_COLUMNS, type SpecialDate, type SpecialInput } from "@/lib/specialDates";
import { createClient } from "@/lib/supabase/client";
import { applyRowChange, useLiveTable } from "@/lib/useLiveTable";

type SpecialMap = Record<string, SpecialDate>;

const toMap = (rows: SpecialDate[]): SpecialMap => Object.fromEntries(rows.map((r) => [r.id, r]));

/** Birthdays, anniversaries and other special dates, kept live across devices. */
export function useSpecialDates(initialSpecials: SpecialDate[]) {
  const [supabase] = useState(createClient);
  const [rows, setRows] = useState<SpecialMap>(() => toMap(initialSpecials));

  const reload = useCallback(async () => {
    try {
      setRows(toMap(await fetchSpecialDates(supabase)));
    } catch {
      // Offline, or the table isn't there yet (migration 0008): keep what's showing.
    }
  }, [supabase]);

  useLiveTable<SpecialDate>(supabase, "special_dates", {
    onChange: (type, row) => setRows((prev) => applyRowChange(prev, type, row)),
    resync: () => void reload(),
  });

  const save = useCallback(
    async (input: SpecialInput, id?: string) => {
      const query = id
        ? supabase.from("special_dates").update(input).eq("id", id)
        : supabase.from("special_dates").insert(input);
      const { data, error } = await query.select(SPECIAL_COLUMNS).single();
      if (error) throw new Error(error.message);
      const saved = data as SpecialDate;
      setRows((prev) => ({ ...prev, [saved.id]: saved }));
      return saved;
    },
    [supabase],
  );

  const remove = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("special_dates").delete().eq("id", id);
      if (error) throw new Error(error.message);
      setRows((prev) => applyRowChange<SpecialDate>(prev, "DELETE", { id }));
    },
    [supabase],
  );

  const specials = useMemo(() => Object.values(rows), [rows]);
  return { specials, save, remove };
}
