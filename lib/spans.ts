import type { DateKey } from "./dates";
import { compareEvents, eventEnd, isMultiDay, overlaps, type CalendarEvent } from "./events";

/** One week's piece of a multi-day event, placed in a row ("lane") of bars. */
export type SpanSegment = {
  event: CalendarEvent;
  /** Column of the first and last day it covers this week (0 = first column). */
  start: number;
  end: number;
  /** Which row of bars it sits in, from the top. */
  lane: number;
  /** It began before this week / carries on after it (draw that end squared off). */
  fromBefore: boolean;
  toAfter: boolean;
};

/**
 * Lay out the multi-day events touching a run of consecutive days (a week row):
 * earliest-starting and longest first, each in the highest lane that's free
 * for all of its days, so bars never overlap.
 */
export function layoutSpans(events: Iterable<CalendarEvent>, days: DateKey[]): { segments: SpanSegment[]; lanes: number } {
  const first = days[0];
  const last = days[days.length - 1];
  const seen = new Set<string>();
  const spans: CalendarEvent[] = [];
  for (const e of events) {
    if (seen.has(e.id) || !isMultiDay(e) || !overlaps(e, first, last)) continue;
    seen.add(e.id);
    spans.push(e);
  }
  spans.sort(compareEvents);

  const taken: boolean[][] = [];
  const segments: SpanSegment[] = [];
  for (const event of spans) {
    const end = eventEnd(event);
    const startCol = event.date <= first ? 0 : days.indexOf(event.date);
    const endCol = end >= last ? days.length - 1 : days.indexOf(end);
    let lane = 0;
    while (taken[lane]?.slice(startCol, endCol + 1).some(Boolean)) lane++;
    taken[lane] ??= Array(days.length).fill(false);
    for (let c = startCol; c <= endCol; c++) taken[lane][c] = true;
    segments.push({ event, start: startCol, end: endCol, lane, fromBefore: event.date < first, toAfter: end > last });
  }
  return { segments, lanes: taken.length };
}

/** All the distinct events listed under any of these days. */
export function eventsOnDays(byDate: Record<DateKey, CalendarEvent[]>, days: DateKey[]): CalendarEvent[] {
  return days.flatMap((d) => byDate[d] ?? []);
}
