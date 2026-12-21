"use client";

import { useCallback, useState } from "react";
import { BILL_COLUMNS, fetchBills, nextDueDate, type Bill, type BillInput } from "@/lib/bills";
import type { DateKey } from "@/lib/dates";
import { createClient } from "@/lib/supabase/client";
import { applyRowChange, useLiveTable } from "@/lib/useLiveTable";

type BillMap = Record<string, Bill>;

const toMap = (bills: Bill[]): BillMap => Object.fromEntries(bills.map((b) => [b.id, b]));
const normalise = (bill: Bill): Bill => ({ ...bill, amount: Number(bill.amount) });

/**
 * Bills, kept live across devices. Mark paid and Undo show straight away and
 * roll back with a message if the save fails.
 */
export function useBills({
  initialBills,
  initialError,
  today,
}: {
  initialBills: Bill[];
  initialError: string | null;
  today: DateKey;
}) {
  const [supabase] = useState(createClient);
  const [bills, setBills] = useState<BillMap>(() => toMap(initialBills));
  const [error, setError] = useState<string | null>(initialError);

  const reload = useCallback(
    async (day: DateKey) => {
      try {
        setBills(toMap(await fetchBills(supabase, day)));
        setError(null);
      } catch {
        setError("Couldn't refresh the bills. Check the internet connection.");
      }
    },
    [supabase],
  );

  useLiveTable<Bill>(supabase, "bills", {
    onChange: (type, row) => setBills((prev) => applyRowChange(prev, type, type === "DELETE" ? row : normalise(row as Bill))),
    resync: () => void reload(today),
  });

  /** Apply a change straight away, save it, and put the bill back if that fails. */
  const update = useCallback(
    async (bill: Bill, patch: Partial<Bill>, failure: string) => {
      setBills((prev) => ({ ...prev, [bill.id]: { ...bill, ...patch } }));
      const { error: saveError } = await supabase.from("bills").update(patch).eq("id", bill.id);
      if (saveError) {
        setBills((prev) => ({ ...prev, [bill.id]: bill }));
        setError(failure);
      } else {
        setError(null);
      }
    },
    [supabase],
  );

  /** Repeating bills roll on to their next due date; one-off bills are marked paid. */
  const markPaid = useCallback(
    (bill: Bill) => {
      const next = nextDueDate(bill);
      const patch: Partial<Bill> = next
        ? { due_date: next, paid_for: bill.due_date, last_paid_on: today }
        : { paid: true, paid_for: bill.due_date, last_paid_on: today };
      return update(bill, patch, `Couldn't mark "${bill.name}" paid. Try again.`);
    },
    [today, update],
  );

  /** Put back the due date that was just paid. */
  const undoPaid = useCallback(
    (bill: Bill) => {
      const patch: Partial<Bill> =
        bill.repeat === "none"
          ? { paid: false, paid_for: null, last_paid_on: null }
          : { due_date: bill.paid_for ?? bill.due_date, paid_for: null, last_paid_on: null };
      return update(bill, patch, `Couldn't undo "${bill.name}". Try again.`);
    },
    [update],
  );

  const save = useCallback(
    async (input: BillInput, id?: string) => {
      const query = id
        ? supabase.from("bills").update(input).eq("id", id)
        : supabase.from("bills").insert(input);
      const { data, error: saveError } = await query.select(BILL_COLUMNS).single();
      if (saveError) throw new Error(saveError.message);
      const saved = normalise(data as Bill);
      setBills((prev) => ({ ...prev, [saved.id]: saved }));
      setError(null);
      return saved;
    },
    [supabase],
  );

  const remove = useCallback(
    async (id: string) => {
      const { error: deleteError } = await supabase.from("bills").delete().eq("id", id);
      if (deleteError) throw new Error(deleteError.message);
      setBills((prev) => applyRowChange<Bill>(prev, "DELETE", { id }));
    },
    [supabase],
  );

  return { bills: Object.values(bills), error, markPaid, undoPaid, save, remove };
}
