import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, parseKey, toKey, type DateKey } from "./dates";

export type BillRepeat = "none" | "weekly" | "fortnightly" | "monthly" | "quarterly" | "yearly";

export type Bill = {
  id: string;
  name: string;
  amount: number;
  due_date: DateKey;
  /** Day of the month for monthly / quarterly / yearly bills. */
  due_day: number | null;
  repeat: BillRepeat;
  last_paid_on: DateKey | null;
  /** Only used by one-off bills. */
  paid: boolean;
  /** The due date that was last paid, so Undo can restore it. */
  paid_for: DateKey | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export type BillInput = Pick<Bill, "name" | "amount" | "due_date" | "due_day" | "repeat">;

export const BILL_COLUMNS =
  "id,name,amount,due_date,due_day,repeat,last_paid_on,paid,paid_for,notes,created_at,updated_at";

export const REPEATS: BillRepeat[] = ["none", "weekly", "fortnightly", "monthly", "quarterly", "yearly"];

export const REPEAT_LABEL: Record<BillRepeat, string> = {
  none: "One-off",
  weekly: "Weekly",
  fortnightly: "Fortnightly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

export const MAX_BILL_NAME = 120;

/** Due in less than a week is amber on the Bills screen (a week today is not yet). */
export const SOON_DAYS = 7;

const MONTHS: Partial<Record<BillRepeat, number>> = { monthly: 1, quarterly: 3, yearly: 12 };

/** Same day-of-month `months` later, clamped to the month's length (31 Jan + 1 → 28/29 Feb). */
function addMonthsOnDay(key: DateKey, months: number, day: number): DateKey {
  const d = parseKey(key);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + months;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return toKey(new Date(Date.UTC(year, month, Math.min(day, daysInMonth))));
}

/** The due date after this one, or null for a one-off bill. */
export function nextDueDate(bill: Pick<Bill, "due_date" | "due_day" | "repeat">): DateKey | null {
  switch (bill.repeat) {
    case "weekly":
      return addDays(bill.due_date, 7);
    case "fortnightly":
      return addDays(bill.due_date, 14);
    case "monthly":
    case "quarterly":
    case "yearly":
      return addMonthsOnDay(bill.due_date, MONTHS[bill.repeat] ?? 1, bill.due_day ?? parseKey(bill.due_date).getUTCDate());
    default:
      return null;
  }
}

/** Was this bill marked paid today (so it shows "Paid" with Undo)? */
export function paidToday(bill: Bill, today: DateKey): boolean {
  return bill.last_paid_on === today && (bill.repeat === "none" ? bill.paid : bill.paid_for !== null);
}

const money = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" });

/** "$1,464.80" */
export function formatMoney(amount: number): string {
  return money.format(amount);
}

const weekdayDayMonth = new Intl.DateTimeFormat("en-AU", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const dayMonthYear = new Intl.DateTimeFormat("en-AU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const dayMonth = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });

/** "Wed 23 Dec" */
export function formatDueDate(key: DateKey): string {
  return weekdayDayMonth.format(parseKey(key)).replace(",", "");
}

/** "18 Dec", or "18 Dec 2027" when it's not this year. */
export function formatShortDate(key: DateKey, today: DateKey): string {
  return (key.slice(0, 4) === today.slice(0, 4) ? dayMonth : dayMonthYear).format(parseKey(key));
}

export type BillStatus = { tone: "paid" | "overdue" | "soon" | "upcoming"; label: string };

export function billStatus(bill: Bill, today: DateKey): BillStatus {
  if (paidToday(bill, today)) {
    return {
      tone: "paid",
      label: bill.repeat === "none" ? "Paid" : `Paid · next due ${formatShortDate(bill.due_date, today)}`,
    };
  }
  if (bill.due_date < today) return { tone: "overdue", label: `Overdue · was due ${formatShortDate(bill.due_date, today)}` };
  if (bill.due_date === today) return { tone: "soon", label: "Due today" };
  if (bill.due_date === addDays(today, 1)) return { tone: "soon", label: "Due tomorrow" };
  const tone = bill.due_date < addDays(today, SOON_DAYS) ? "soon" : "upcoming";
  return { tone, label: `Due ${formatDueDate(bill.due_date)}` };
}

/** Unpaid bills, plus any marked paid today (so Undo is still there). */
export async function fetchBills(supabase: SupabaseClient, today: DateKey) {
  const { data, error } = await supabase
    .from("bills")
    .select(BILL_COLUMNS)
    .or(`paid.eq.false,last_paid_on.eq.${today}`)
    .order("due_date");
  if (error) throw error;
  return ((data ?? []) as Bill[]).map((b) => ({ ...b, amount: Number(b.amount) }));
}
