import { addDays, parseKey, toKey, type DateKey } from "./dates";

/**
 * Victorian public holidays, worked out for any year. Not stored anywhere.
 *
 * Not included: the Friday before the AFL Grand Final, which the government
 * sets each year (add it as an "Other" special date).
 */
export type Holiday = { date: DateKey; name: string };

const day = (year: number, month: number, d: number): DateKey => toKey(new Date(Date.UTC(year, month - 1, d)));
const weekdayOf = (key: DateKey) => parseKey(key).getUTCDay(); // 0 = Sunday ... 6 = Saturday
const isWeekend = (key: DateKey) => weekdayOf(key) === 0 || weekdayOf(key) === 6;

/** The nth (1-based) given weekday of a month, e.g. the 2nd Monday of March. */
function nthWeekday(year: number, month: number, weekday: number, n: number): DateKey {
  const first = day(year, month, 1);
  const offset = (weekday - weekdayOf(first) + 7) % 7;
  return addDays(first, offset + (n - 1) * 7);
}

/** Easter Sunday (Gregorian calendar; Meeus/Jones/Butcher algorithm). */
export function easterSunday(year: number): DateKey {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const date = ((h + l - 7 * m + 114) % 31) + 1;
  return day(year, month, date);
}

const MONDAY = 1;
const TUESDAY = 2;

function compute(year: number): Holiday[] {
  const list: Holiday[] = [];
  const add = (date: DateKey, name: string) => list.push({ date, name });

  // New Year's Day; on a weekend, the following Monday as well.
  const newYear = day(year, 1, 1);
  add(newYear, "New Year's Day");
  if (weekdayOf(newYear) === 6) add(addDays(newYear, 2), "New Year's Day (observed)");
  if (weekdayOf(newYear) === 0) add(addDays(newYear, 1), "New Year's Day (observed)");

  // Australia Day; on a weekend, the holiday moves to the following Monday.
  const ausDay = day(year, 1, 26);
  add(ausDay, "Australia Day");
  if (weekdayOf(ausDay) === 6) add(addDays(ausDay, 2), "Australia Day (observed)");
  if (weekdayOf(ausDay) === 0) add(addDays(ausDay, 1), "Australia Day (observed)");

  add(nthWeekday(year, 3, MONDAY, 2), "Labour Day");

  const easter = easterSunday(year);
  add(addDays(easter, -2), "Good Friday");
  add(addDays(easter, -1), "Easter Saturday");
  add(easter, "Easter Sunday");
  add(addDays(easter, 1), "Easter Monday");

  add(day(year, 4, 25), "ANZAC Day"); // No replacement day in Victoria.
  add(nthWeekday(year, 6, MONDAY, 2), "King's Birthday");
  add(nthWeekday(year, 11, TUESDAY, 1), "Melbourne Cup");

  // Christmas and Boxing Day; on a weekend, an extra day on the 27th / 28th.
  const christmas = day(year, 12, 25);
  const boxing = day(year, 12, 26);
  add(christmas, "Christmas Day");
  add(boxing, "Boxing Day");
  if (isWeekend(christmas)) add(day(year, 12, 27), "Christmas Day (additional)");
  if (isWeekend(boxing)) add(day(year, 12, 28), "Boxing Day (additional)");

  return list.sort((a, b) => a.date.localeCompare(b.date));
}

const cache = new Map<number, Holiday[]>();

export function victorianHolidays(year: number): Holiday[] {
  if (!cache.has(year)) cache.set(year, compute(year));
  return cache.get(year)!;
}

export function holidaysOn(key: DateKey): Holiday[] {
  return victorianHolidays(Number(key.slice(0, 4))).filter((h) => h.date === key);
}
