"use client";

import { useId, useState } from "react";
import Sheet, { DeleteButton, sheetStyles as sheet } from "@/components/sheet/Sheet";
import { MAX_BILL_NAME, REPEAT_LABEL, REPEATS, type Bill, type BillInput, type BillRepeat } from "@/lib/bills";
import { parseKey, type DateKey } from "@/lib/dates";
import styles from "./BillSheet.module.css";

type Props = {
  bill: Bill | null;
  today: DateKey;
  onClose: () => void;
  onSave: (input: BillInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

/** "$1,234.50", "1234.5", "1 234" -> 1234.5; null if it isn't a sensible amount. */
function parseAmount(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return null;
  const value = Number(clean);
  return value <= 99_999_999.99 ? value : null;
}

const amountText = (amount: number) => (Number.isInteger(amount) ? String(amount) : amount.toFixed(2));

export default function BillSheet({ bill, today, onClose, onSave, onDelete }: Props) {
  const id = useId();
  const [name, setName] = useState(bill?.name ?? "");
  const [amount, setAmount] = useState(bill ? amountText(bill.amount) : "");
  const [dueDate, setDueDate] = useState<DateKey>(bill?.due_date ?? today);
  const [repeat, setRepeat] = useState<BillRepeat>(bill?.repeat ?? "monthly");
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    name !== (bill?.name ?? "") ||
    amount !== (bill ? amountText(bill.amount) : "") ||
    (bill !== null && (dueDate !== bill.due_date || repeat !== bill.repeat));

  async function submit() {
    const cleanName = name.trim().replace(/\s+/g, " ");
    if (!cleanName) {
      setError("Give the bill a name.");
      return;
    }
    const value = parseAmount(amount);
    if (value === null) {
      setError("Enter the amount in dollars, like 79 or 284.50.");
      return;
    }
    if (!dueDate) {
      setError("Pick the due date.");
      return;
    }
    setBusy("saving");
    setError(null);
    try {
      await onSave(
        { name: cleanName, amount: value, due_date: dueDate, due_day: parseKey(dueDate).getUTCDate(), repeat },
        bill?.id,
      );
    } catch (err) {
      setError(`Couldn't save: ${err instanceof Error ? err.message : "please try again"}`);
      setBusy(null);
    }
  }

  async function remove() {
    if (!bill) return;
    setBusy("deleting");
    setError(null);
    try {
      await onDelete(bill.id);
    } catch (err) {
      setError(`Couldn't delete: ${err instanceof Error ? err.message : "please try again"}`);
      setBusy(null);
    }
  }

  return (
    <Sheet
      title={bill ? "Edit bill" : "New bill"}
      dirty={dirty}
      busy={busy !== null}
      saving={busy === "saving"}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className={sheet.field}>
        <span className={sheet.label}>Bill</span>
        <input
          className={sheet.titleInput}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Electricity"
          maxLength={MAX_BILL_NAME}
          data-autofocus={!bill || undefined}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="next"
        />
      </label>

      <div className={styles.row}>
        <label className={sheet.field}>
          <span className={sheet.label}>Amount</span>
          <span className={styles.money}>
            <span className={styles.dollar} aria-hidden="true">
              $
            </span>
            <input
              className={`${sheet.input} ${styles.amountInput}`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="next"
            />
          </span>
        </label>

        <label className={sheet.field}>
          <span className={sheet.label}>{bill ? "Next due" : "Due"}</span>
          <input
            className={sheet.input}
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            required
          />
        </label>
      </div>

      <div className={sheet.field}>
        <span className={sheet.label} id={`${id}-repeat`}>
          Repeats
        </span>
        <div className={styles.repeats} role="radiogroup" aria-labelledby={`${id}-repeat`}>
          {REPEATS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={repeat === r}
              className={styles.repeat}
              onClick={() => setRepeat(r)}
            >
              {REPEAT_LABEL[r]}
            </button>
          ))}
        </div>
        <p className={sheet.hint}>
          {repeat === "none"
            ? "Mark paid takes it off the list."
            : "Mark paid moves it on to the next due date."}
        </p>
      </div>

      {error && (
        <p className={sheet.error} role="alert">
          {error}
        </p>
      )}

      {bill && <DeleteButton label="Delete bill" busy={busy !== null} onDelete={remove} />}
    </Sheet>
  );
}
