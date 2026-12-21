"use client";

import { useState } from "react";
import { billStatus, formatMoney, paidToday, REPEAT_LABEL, type Bill, type BillInput } from "@/lib/bills";
import type { DateKey } from "@/lib/dates";
import { useIdleReset } from "@/lib/kiosk";
import { useToday } from "@/lib/useToday";
import BillSheet from "./BillSheet";
import styles from "./BillsView.module.css";
import { useBills } from "./useBills";

type SheetState = { bill: Bill | null } | null;

export default function BillsView({
  initialToday,
  initialBills,
  initialError,
}: {
  initialToday: DateKey;
  initialBills: Bill[];
  initialError: string | null;
}) {
  const today = useToday(initialToday);
  const { bills, error, markPaid, undoPaid, save, remove } = useBills({ initialBills, initialError, today });
  const [sheet, setSheet] = useState<SheetState>(null);
  useIdleReset(() => setSheet(null));

  // Most urgent first. A bill paid today keeps its old place, so Undo is right where you tapped.
  const sortKey = (b: Bill) => (paidToday(b, today) ? (b.paid_for ?? b.due_date) : b.due_date);
  const rows = bills
    .filter((b) => b.repeat !== "none" || !b.paid || paidToday(b, today))
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || a.name.localeCompare(b.name));

  const unpaidTotal = rows.filter((b) => !paidToday(b, today)).reduce((sum, b) => sum + b.amount, 0);

  const saveBill = async (input: BillInput, id?: string) => {
    await save(input, id);
    setSheet(null);
  };

  const deleteBill = async (id: string) => {
    await remove(id);
    setSheet(null);
  };

  return (
    <div className={styles.layout}>
      <section className={styles.card} aria-labelledby="bills-title">
        <div className={styles.cardHead}>
          <div>
            <h2 id="bills-title" className={styles.cardTitle}>
              Upcoming bills
            </h2>
            <p className={styles.cardSub}>
              Unpaid total {formatMoney(unpaidTotal)} · ticking paid rolls a bill to its next due date
            </p>
          </div>
          <button type="button" className={styles.addButton} onClick={() => setSheet({ bill: null })}>
            + Add bill
          </button>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        {rows.length === 0 ? (
          <p className={styles.empty}>No bills yet. Tap + Add bill for rego, power, phone and the like.</p>
        ) : (
          <ul className={styles.list}>
            {rows.map((bill) => {
              const status = billStatus(bill, today);
              const paid = status.tone === "paid";
              return (
                <li key={bill.id} className={styles.row}>
                  <div className={styles.nameCell}>
                    <div className={styles.name}>{bill.name}</div>
                    <div className={styles.repeat}>{REPEAT_LABEL[bill.repeat]}</div>
                  </div>
                  <div className={styles.statusCell}>
                    <span className={styles.status} data-tone={status.tone}>
                      {status.label}
                    </span>
                  </div>
                  <div className={styles.amount}>{formatMoney(bill.amount)}</div>
                  <button
                    type="button"
                    className={styles.payButton}
                    data-paid={paid || undefined}
                    onClick={() => void (paid ? undoPaid(bill) : markPaid(bill))}
                    aria-label={paid ? `Undo paying ${bill.name}` : `Mark ${bill.name} paid`}
                  >
                    {paid ? "Undo" : "Mark paid"}
                  </button>
                  <button
                    type="button"
                    className={styles.edit}
                    onClick={() => setSheet({ bill })}
                    aria-label={`Edit ${bill.name}`}
                  >
                    Edit
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {sheet && (
        <BillSheet
          key={sheet.bill?.id ?? "new"}
          bill={sheet.bill}
          today={today}
          onClose={() => setSheet(null)}
          onSave={saveBill}
          onDelete={deleteBill}
        />
      )}
    </div>
  );
}
