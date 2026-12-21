"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CHORE_COLUMNS,
  COMPLETION_COLUMNS,
  fetchChoreBoard,
  type Chore,
  type ChoreCompletion,
  type ChoreInput,
} from "@/lib/chores";
import type { DateKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import { useLiveTable } from "@/lib/useLiveTable";

const toMap = <T extends { id: string }>(rows: T[]): Record<string, T> =>
  Object.fromEntries(rows.map((r) => [r.id, r]));

const occurrence = (choreId: string, date: DateKey) => `${choreId}|${date}`;

let tempCount = 0;

/**
 * Chores and their ticks, kept live across devices. Ticking is instant and
 * rolled back with a message if the save fails.
 */
export function useChores({
  initialChores,
  initialCompletions,
  initialError,
  today,
}: {
  initialChores: Chore[];
  initialCompletions: ChoreCompletion[];
  initialError: string | null;
  today: DateKey;
}) {
  const [supabase] = useState(createClient);
  const [chores, setChores] = useState(() => toMap(initialChores));
  const [completions, setCompletions] = useState(() => toMap(initialCompletions));
  const [error, setError] = useState<string | null>(initialError);

  /** Completion for a chore on a date, if it's been ticked. */
  const ticks = useMemo(
    () => new Map(Object.values(completions).map((c) => [occurrence(c.chore_id, c.due_date), c])),
    [completions],
  );

  const reload = useCallback(
    async (day: DateKey) => {
      try {
        const board = await fetchChoreBoard(supabase, day);
        setChores(toMap(board.chores));
        setCompletions(toMap(board.completions));
        setError(null);

        // Tidy up: one-off jobs ticked before today have dropped off for good.
        const finished = board.chores
          .filter((c) => c.kind === "one_off")
          .filter((c) => board.completions.some((k) => k.chore_id === c.id && k.due_date < day))
          .map((c) => c.id);
        if (finished.length > 0) {
          void supabase.from("chores").update({ active: false }).in("id", finished);
        }
      } catch {
        setError("Couldn't refresh the chores. Check the internet connection.");
      }
    },
    [supabase],
  );

  // A tick or an edit can arrive as several row changes; re-fetch once.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (pending.current) clearTimeout(pending.current);
  }, []);
  const refreshSoon = (day: DateKey) => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => void reload(day), 400);
  };

  useLiveTable(supabase, "chores", {
    onChange: () => refreshSoon(today),
    resync: () => void reload(today),
  });
  useLiveTable(supabase, "chore_completions", {
    onChange: () => refreshSoon(today),
    resync: () => {}, // The chores feed above already resyncs everything.
  });

  /** Tick or untick one occurrence of a chore. */
  const toggle = useCallback(
    async (chore: Chore, dueDate: DateKey) => {
      const existing = ticks.get(occurrence(chore.id, dueDate));
      if (existing) {
        setCompletions((prev) => {
          const next = { ...prev };
          delete next[existing.id];
          return next;
        });
        const { error: deleteError } = await supabase.from("chore_completions").delete().eq("id", existing.id);
        if (deleteError) {
          setCompletions((prev) => ({ ...prev, [existing.id]: existing }));
          setError(`Couldn't untick "${chore.title}". Try again.`);
        } else {
          setError(null);
        }
        return;
      }

      const temp: ChoreCompletion = {
        id: `temp-${++tempCount}`,
        chore_id: chore.id,
        due_date: dueDate,
        completed_at: new Date().toISOString(),
      };
      setCompletions((prev) => ({ ...prev, [temp.id]: temp }));
      const { data, error: insertError } = await supabase
        .from("chore_completions")
        .insert({ chore_id: chore.id, due_date: dueDate })
        .select(COMPLETION_COLUMNS)
        .single();
      setCompletions((prev) => {
        const next = { ...prev };
        delete next[temp.id];
        if (data) next[(data as ChoreCompletion).id] = data as ChoreCompletion;
        return next;
      });
      if (insertError) {
        if (insertError.code === "23505") {
          void reload(today); // Ticked on another device a moment ago.
        } else {
          setError(`Couldn't tick "${chore.title}". Try again.`);
        }
      } else {
        setError(null);
      }
    },
    [reload, supabase, ticks, today],
  );

  const save = useCallback(
    async (input: ChoreInput, id?: string) => {
      const query = id
        ? supabase.from("chores").update(input).eq("id", id)
        : supabase.from("chores").insert(input);
      const { data, error: saveError } = await query.select(CHORE_COLUMNS).single();
      if (saveError) throw new Error(saveError.message);
      const saved = data as Chore;
      setChores((prev) => ({ ...prev, [saved.id]: saved }));
      setError(null);
      return saved;
    },
    [supabase],
  );

  const remove = useCallback(
    async (id: string) => {
      // Its ticks go with it (on delete cascade).
      const { error: deleteError } = await supabase.from("chores").delete().eq("id", id);
      if (deleteError) throw new Error(deleteError.message);
      setChores((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    },
    [supabase],
  );

  const isTicked = useCallback((choreId: string, date: DateKey) => ticks.has(occurrence(choreId, date)), [ticks]);

  return { chores: Object.values(chores), completions: Object.values(completions), error, isTicked, toggle, save, remove };
}
