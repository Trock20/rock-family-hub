/**
 * Date helpers. All calendar dates are plain "YYYY-MM-DD" keys in the
 * household's timezone (Australia/Melbourne); event times are wall-clock
 * "HH:MM[:SS]" strings. Calendar maths runs on UTC-midnight Date objects so the
 * device's own timezone never shifts a day.
 */

export const TIME_ZONE = "Australia/Melbourne";
export const LOCALE = "en-AU";

export type DateKey = string; // YYYY-MM-DD

const pad = (n: number) => String(n).padStart(2, "0");

const melbourneParts = new Intl.DateTimeFormat("en-AU", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Current wall-clock date and time in Melbourne. */
export function melbourneNow(now: Date = new Date()) {
  const parts: Record<string, string> = {};
  for (const p of melbourneParts.formatToParts(now)) parts[p.type] = p.value;
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute);
  return { year, month, day, hour, minute, key: `${year}-${pad(month)}-${pad(day)}` as DateKey };
}

export function todayKey(now: Date = new Date()): DateKey {
  return melbourneNow(now).key;
}

export function parseKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toKey(date: Date): DateKey {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDays(key: DateKey, days: number): DateKey {
  const d = parseKey(key);
  d.setUTCDate(d.getUTCDate() + days);
  return toKey(d);
}

/** A month is identified by its first day, e.g. "2026-12-01". */
export function monthOf(key: DateKey): DateKey {
  return key.slice(0, 8) + "01";
}

export function addMonths(monthKey: DateKey, delta: number): DateKey {
  const d = parseKey(monthKey);
  return toKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, 1)));
}

/** Monday-start grid for a month: 5 or 6 full weeks of date keys. */
export function monthGrid(monthKey: DateKey): DateKey[] {
  const first = parseKey(monthKey);
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const weeks = Math.ceil((lead + daysInMonth) / 7);
  const start = addDays(monthKey, -lead);
  return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
}

/** A week is identified by its Monday. */
export function weekOf(key: DateKey): DateKey {
  const lead = (parseKey(key).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(key, -lead);
}

/** Monday to Sunday date keys for a week. */
export function weekDays(weekKey: DateKey): DateKey[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekKey, i));
}

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(LOCALE, { ...options, timeZone: "UTC" });

const longDayFmt = fmt({ weekday: "long", day: "numeric", month: "long" });
const monthYearFmt = fmt({ month: "long", year: "numeric" });

/** "Monday 21 December" */
export function formatLongDay(key: DateKey): string {
  return longDayFmt.format(parseKey(key)).replace(",", "");
}

/** "December 2026" */
export function formatMonthYear(monthKey: DateKey): string {
  return monthYearFmt.format(parseKey(monthKey));
}

const dayMonthFmt = fmt({ day: "numeric", month: "long" });
const dayMonthShortFmt = fmt({ day: "numeric", month: "short" });

/** "21 Dec" */
export function formatDayMonthShort(key: DateKey): string {
  return dayMonthShortFmt.format(parseKey(key));
}

const weekdayDayMonthFmt = fmt({ weekday: "short", day: "numeric", month: "short" });

/** "Fri 1 Jan" */
export function formatWeekdayDayMonth(key: DateKey): string {
  return weekdayDayMonthFmt.format(parseKey(key)).replace(",", "");
}

/** "21 – 27 December 2026", or "28 December – 3 January 2027" across months. */
export function formatWeekRange(weekKey: DateKey): string {
  const start = parseKey(weekKey);
  const end = parseKey(addDays(weekKey, 6));
  const tail = `${dayMonthFmt.format(end)} ${end.getUTCFullYear()}`;
  return start.getUTCMonth() === end.getUTCMonth()
    ? `${start.getUTCDate()} – ${tail}`
    : `${dayMonthFmt.format(start)} – ${tail}`;
}

export const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** "15:00:00" -> { time: "3:00", period: "pm" } */
export function splitTime(time: string): { time: string; period: "am" | "pm" } {
  const [h, m] = time.split(":").map(Number);
  const period = h >= 12 ? "pm" : "am";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return { time: `${hour}:${pad(m)}`, period };
}

/** "15:00:00" -> "3:00 pm" */
export function formatTime(time: string): string {
  const { time: t, period } = splitTime(time);
  return `${t} ${period}`;
}

/** "HH:MM" for <input type="time"> */
export function toInputTime(time: string | null | undefined): string {
  return time ? time.slice(0, 5) : "";
}
