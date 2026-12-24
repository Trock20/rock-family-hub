import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, type DateKey } from "./dates";
import { holidaysOn } from "./holidays";

/**
 * Special dates: birthdays, anniversaries and other yearly (or one-off) days.
 * No person, no time. Victorian public holidays are added by the app.
 */
export type SpecialKind = "birthday" | "anniversary" | "other";

export type SpecialDate = {
  id: string;
  kind: SpecialKind;
  name: string;
  month: number;
  day: number;
  /** Year born / year it started (yearly), or the year it happens (one-off). */
  year: number | null;
  repeats_yearly: boolean;
  created_at: string;
  updated_at: string;
};

export type SpecialInput = Pick<SpecialDate, "kind" | "name" | "month" | "day" | "year" | "repeats_yearly">;

export const SPECIAL_COLUMNS = "id,kind,name,month,day,year,repeats_yearly,created_at,updated_at";

/** Show Victorian public holidays on the calendar. */
export const SHOW_PUBLIC_HOLIDAYS = true;

/** Reminders in the alerts banner: this many days before, and on the day. */
export const SPECIAL_REMIND_DAYS = 7;

export const MAX_SPECIAL_NAME = 120;

export const SPECIAL_KINDS: SpecialKind[] = ["birthday", "anniversary", "other"];

export const SPECIAL_KIND_LABEL: Record<SpecialKind, string> = {
  birthday: "Birthday",
  anniversary: "Anniversary",
  other: "Other",
};

export const SPECIAL_ICON: Record<SpecialKind | "holiday", string> = {
  birthday: "🎂",
  anniversary: "🥂",
  other: "⭐",
  holiday: "🇦🇺",
};

/** A special date or public holiday as it falls on one day. */
export type DayMark = {
  key: string;
  kind: SpecialKind | "holiday";
  icon: string;
  /** Short, for tight spaces: "Laura", "Melbourne Cup". */
  label: string;
  /** Full: "Laura's birthday · turns 36", "Tom & Laura's wedding anniversary · 10 years". */
  text: string;
  /** The stored row (not set for public holidays). */
  special?: SpecialDate;
};

const isLeapYear = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** Does this special date fall on this day? 29 Feb dates show on 28 Feb in other years. */
export function specialOccursOn(s: SpecialDate, key: DateKey): boolean {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const d = Number(key.slice(8, 10));
  if (!s.repeats_yearly) return s.year === y && s.month === m && s.day === d;
  if (s.month === m && s.day === d) return true;
  return s.month === 2 && s.day === 29 && m === 2 && d === 28 && !isLeapYear(y);
}

const possessive = (name: string) => (/s$/i.test(name) ? `${name}'` : `${name}'s`);

/** "Laura's birthday · turns 36" for the year it's shown in. */
export function specialText(s: Pick<SpecialDate, "kind" | "name" | "year" | "repeats_yearly">, shownYear: number): string {
  const years = s.repeats_yearly && s.year && shownYear > s.year ? shownYear - s.year : null;
  if (s.kind === "birthday") {
    const base = /birthday/i.test(s.name) ? s.name : `${possessive(s.name)} birthday`;
    return years ? `${base} · turns ${years}` : base;
  }
  if (s.kind === "anniversary") {
    const base = /anniversary/i.test(s.name) ? s.name : `${s.name} anniversary`;
    return years ? `${base} · ${years} ${years === 1 ? "year" : "years"}` : base;
  }
  return s.name;
}

const KIND_ORDER: Record<DayMark["kind"], number> = { birthday: 0, anniversary: 1, other: 2, holiday: 3 };

/** Everything special on a day: birthdays, anniversaries and other dates, then public holidays. */
export function marksOn(key: DateKey, specials: SpecialDate[]): DayMark[] {
  const year = Number(key.slice(0, 4));
  const marks: DayMark[] = specials
    .filter((s) => specialOccursOn(s, key))
    .map((s) => ({
      key: `${s.id}-${key}`,
      kind: s.kind,
      icon: SPECIAL_ICON[s.kind],
      label: s.name,
      text: specialText(s, year),
      special: s,
    }));
  if (SHOW_PUBLIC_HOLIDAYS) {
    for (const h of holidaysOn(key)) {
      marks.push({ key: `holiday-${h.date}-${h.name}`, kind: "holiday", icon: SPECIAL_ICON.holiday, label: h.name, text: h.name });
    }
  }
  return marks.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.label.localeCompare(b.label));
}

/** Stored special dates falling exactly `daysAhead` days after today (for reminders). */
export function specialsInDays(specials: SpecialDate[], today: DateKey, daysAhead: number) {
  const key = addDays(today, daysAhead);
  return specials.filter((s) => specialOccursOn(s, key)).map((s) => ({ special: s, date: key }));
}

export async function fetchSpecialDates(supabase: SupabaseClient) {
  const { data, error } = await supabase.from("special_dates").select(SPECIAL_COLUMNS).order("month").order("day");
  if (error) throw error;
  return (data ?? []) as SpecialDate[];
}
