"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/icons";
import { buildAlerts, fetchBillsDue, type Alert, type BillDue } from "@/lib/alerts";
import { fetchChoreBoard, type Chore, type ChoreCompletion } from "@/lib/chores";
import { melbourneNow, type DateKey } from "@/lib/dates";
import { fetchEventsInRange, type CalendarEvent } from "@/lib/events";
import { fetchSpecialDates, type SpecialDate } from "@/lib/specialDates";
import { createClient } from "@/lib/supabase/client";
import { useMinute } from "@/lib/useClock";
import { useLiveTable } from "@/lib/useLiveTable";
import styles from "./AlertsBar.module.css";

type Data = {
  day: DateKey;
  events: CalendarEvent[];
  chores: Chore[];
  completions: ChoreCompletion[];
  bills: BillDue[];
  specials: SpecialDate[];
};

const DISMISSED_KEY = "rfh-dismissed-alerts";

/** Alert tones that aren't a person's colour. */
const TONES = new Set<string>(["warn", "danger", "special"]);

/** Dismissals are per device and per day: { alertId: day }. Old days are dropped. */
function readDismissed(today: DateKey): Set<string> {
  try {
    const stored = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? "{}") as Record<string, string>;
    return new Set(Object.entries(stored).filter(([, day]) => day === today).map(([id]) => id));
  } catch {
    return new Set();
  }
}

function writeDismissed(ids: Set<string>, today: DateKey) {
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(Object.fromEntries([...ids].map((id) => [id, today]))));
  } catch {
    // Private mode or full storage: the dismissal just won't survive a reload.
  }
}

/**
 * The strip of alerts under the header: events starting soon, today's chores,
 * bills due or overdue, and birthdays/anniversaries (a week ahead and on the day). Tap View to jump there, × to hide it for today.
 */
export default function AlertsBar() {
  const minute = useMinute();
  const now = minute === null ? null : melbourneNow(new Date(minute));
  const today = now?.key ?? null;

  const [supabase] = useState(createClient);
  const [data, setData] = useState<Data | null>(null);
  const [dismissed, setDismissed] = useState<{ day: DateKey; ids: Set<string> } | null>(null);

  const load = useCallback(
    async (day: DateKey) => {
      // Each part is optional: a missing table or a blip just leaves that part out.
      const [events, board, bills, specials] = await Promise.allSettled([
        fetchEventsInRange(supabase, day, day),
        fetchChoreBoard(supabase, day),
        fetchBillsDue(supabase, day),
        fetchSpecialDates(supabase),
      ]);
      setData((prev) => ({
        day,
        events: events.status === "fulfilled" ? events.value : (prev?.events ?? []),
        chores: board.status === "fulfilled" ? board.value.chores : (prev?.chores ?? []),
        completions: board.status === "fulfilled" ? board.value.completions : (prev?.completions ?? []),
        bills: bills.status === "fulfilled" ? bills.value : (prev?.bills ?? []),
        specials: specials.status === "fulfilled" ? specials.value : (prev?.specials ?? []),
      }));
    },
    [supabase],
  );

  // First load, and again when the date rolls over at midnight.
  useEffect(() => {
    if (!today) return;
    const timer = setTimeout(() => void load(today), 0);
    return () => clearTimeout(timer);
  }, [today, load]);

  // Ticks, edits and payments from any device arrive here; re-fetch once per burst.
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (pending.current) clearTimeout(pending.current);
  }, []);
  const refreshSoon = () => {
    if (!today) return;
    if (pending.current) clearTimeout(pending.current);
    const day = today;
    pending.current = setTimeout(() => void load(day), 400);
  };
  const live = { onChange: refreshSoon, resync: refreshSoon };
  useLiveTable(supabase, "events", live);
  useLiveTable(supabase, "chores", live);
  useLiveTable(supabase, "chore_completions", live);
  useLiveTable(supabase, "bills", live);
  useLiveTable(supabase, "special_dates", live);

  if (!now || !today || !data) return null;

  // Read this device's dismissals once per day (localStorage isn't there on the server).
  const hidden = dismissed?.day === today ? dismissed.ids : null;
  if (hidden === null) {
    setDismissed({ day: today, ids: readDismissed(today) });
    return null;
  }

  const alerts = buildAlerts({
    today,
    nowMinutes: now.hour * 60 + now.minute,
    events: data.events,
    chores: data.chores,
    completions: data.completions,
    bills: data.bills,
    specials: data.specials,
  }).filter((a) => !hidden.has(a.id));

  const dismiss = (id: string) => {
    const ids = new Set(hidden);
    ids.add(id);
    writeDismissed(ids, today);
    setDismissed({ day: today, ids });
  };

  return <AlertsList alerts={alerts} onDismiss={dismiss} />;
}

/** The alert bubbles themselves. Renders nothing when there are none. */
export function AlertsList({ alerts, onDismiss }: { alerts: Alert[]; onDismiss: (id: string) => void }) {
  if (alerts.length === 0) return null;
  return (
    <ul className={styles.bar} aria-label="Alerts">
      {alerts.map((alert) => (
        <li
          key={alert.id}
          className={styles.alert}
          data-who={TONES.has(alert.tone) ? undefined : alert.tone}
          data-tone={TONES.has(alert.tone) ? alert.tone : undefined}
        >
          <span className={styles.dot} aria-hidden="true" />
          <span className={styles.text}>{alert.text}</span>
          <Link href={alert.href} className={styles.view}>
            View
          </Link>
          <button
            type="button"
            className={styles.dismiss}
            onClick={() => onDismiss(alert.id)}
            aria-label={`Dismiss: ${alert.text}`}
          >
            <CloseIcon size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}
