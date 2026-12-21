"use client";

import { todayKey, type DateKey } from "./dates";
import { useMinute } from "./useClock";

/**
 * Today's date in Melbourne. Starts from the server's value so the first
 * render matches, then follows the clock so a kiosk rolls over at midnight.
 */
export function useToday(initialToday: DateKey): DateKey {
  const minute = useMinute();
  return minute === null ? initialToday : todayKey(new Date(minute));
}
