"use client";

import { useState } from "react";
import { CheckIcon } from "@/components/icons";
import {
  dateOfTimestamp,
  nextDue,
  relativeDay,
  scheduleLabel,
  type Chore,
  type ChoreCompletion,
  type ChoreInput,
} from "@/lib/chores";
import type { DateKey } from "@/lib/dates";
import { WHO_LABEL } from "@/lib/people";
import { useIdleReset } from "@/lib/kiosk";
import { useToday } from "@/lib/useToday";
import ChoreSheet, { type ChoreTarget } from "./ChoreSheet";
import styles from "./ChoresView.module.css";
import { useChores } from "./useChores";

type Row = {
  chore: Chore;
  /** The occurrence a tick applies to. */
  date: DateKey | null;
  done: boolean;
  meta: string;
  status: string;
  /** "Due today" gets emphasis. */
  urgent: boolean;
};

export default function ChoresView({
  initialToday,
  initialChores,
  initialCompletions,
  initialError,
}: {
  initialToday: DateKey;
  initialChores: Chore[];
  initialCompletions: ChoreCompletion[];
  initialError: string | null;
}) {
  const today = useToday(initialToday);
  const { chores, completions, error, isTicked, toggle, save, remove } = useChores({
    initialChores,
    initialCompletions,
    initialError,
    today,
  });
  const [sheet, setSheet] = useState<ChoreTarget | null>(null);
  useIdleReset(() => setSheet(null));

  // Repeating chores: each shows its next occurrence (today if it's due today).
  const scheduled: Row[] = chores
    .filter((c) => c.kind === "scheduled")
    .map((chore) => {
      const date = nextDue(chore, today);
      const done = date !== null && isTicked(chore.id, date);
      let status = "Not due in the next fortnight";
      if (date) {
        const when = relativeDay(date, today);
        if (done) status = date === today ? "Done" : `Done early for ${when}`;
        else if (date === today) status = "Due today";
        else if (when === "tomorrow") status = "Tomorrow";
        else status = `Next ${when}`;
      }
      return { chore, date, done, meta: scheduleLabel(chore), status, urgent: !done && date === today };
    })
    .sort(
      (a, b) =>
        (a.date ?? "9999").localeCompare(b.date ?? "9999") ||
        (a.chore.due_time ?? "").localeCompare(b.chore.due_time ?? "") ||
        a.chore.title.localeCompare(b.chore.title),
    );

  // One-off jobs: stay (ticked) for the rest of the day they're done, then drop off.
  const finishedBefore = new Set(completions.filter((k) => k.due_date < today).map((k) => k.chore_id));
  const oneOff: Row[] = chores
    .filter((c) => c.kind === "one_off" && !finishedBefore.has(c.id))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((chore) => {
      const done = isTicked(chore.id, today);
      return {
        chore,
        date: today,
        done,
        meta: `Added ${relativeDay(dateOfTimestamp(chore.created_at), today)}`,
        status: done ? "Done today" : "",
        urgent: false,
      };
    });

  const saveChore = async (input: ChoreInput, id?: string) => {
    await save(input, id);
    setSheet(null);
  };

  const deleteChore = async (id: string) => {
    await remove(id);
    setSheet(null);
  };

  const renderRow = ({ chore, date, done, meta, status, urgent }: Row) => (
    <li key={chore.id} className={styles.row} data-who={chore.who} data-done={done || undefined}>
      <button
        type="button"
        className={styles.tick}
        onClick={() => date && void toggle(chore, date)}
        disabled={!date}
        aria-label={done ? `Untick ${chore.title}` : `Tick off ${chore.title}`}
      >
        <span className={styles.circle}>{done && <CheckIcon size={14} />}</span>
      </button>
      <div className={styles.text}>
        <div className={styles.title}>{chore.title}</div>
        <div className={styles.meta}>
          {meta}
          {meta && status && " · "}
          {status && <span className={urgent ? styles.urgent : undefined}>{status}</span>}
        </div>
      </div>
      <span className={styles.who}>{WHO_LABEL[chore.who]}</span>
      <button
        type="button"
        className={styles.edit}
        onClick={() => setSheet({ mode: "edit", chore })}
        aria-label={`Edit ${chore.title}`}
      >
        Edit
      </button>
    </li>
  );

  return (
    <div className={styles.layout}>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.columns}>
        <section className={styles.card} aria-labelledby="scheduled-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="scheduled-title" className={styles.cardTitle}>
                Scheduled
              </h2>
              <p className={styles.cardSub}>Repeat by themselves and reset when due</p>
            </div>
            <button
              type="button"
              className={styles.addButton}
              onClick={() => setSheet({ mode: "new", kind: "scheduled" })}
            >
              + New
            </button>
          </div>
          {scheduled.length === 0 ? (
            <p className={styles.empty}>No repeating chores yet. Tap + New for the bins, watering and the like.</p>
          ) : (
            <ul className={styles.list}>{scheduled.map(renderRow)}</ul>
          )}
        </section>

        <section className={styles.card} aria-labelledby="oneoff-title">
          <div className={styles.cardHead}>
            <div>
              <h2 id="oneoff-title" className={styles.cardTitle}>
                One-off
              </h2>
              <p className={styles.cardSub}>Drop off once ticked</p>
            </div>
            <button
              type="button"
              className={styles.addButton}
              onClick={() => setSheet({ mode: "new", kind: "one_off" })}
            >
              + Add
            </button>
          </div>
          {oneOff.length === 0 ? (
            <p className={styles.empty}>Nothing waiting. Tap + Add for one-off jobs.</p>
          ) : (
            <ul className={styles.list}>{oneOff.map(renderRow)}</ul>
          )}
        </section>
      </div>

      {sheet && (
        <ChoreSheet
          key={sheet.mode === "edit" ? sheet.chore.id : `new-${sheet.kind}`}
          target={sheet}
          today={today}
          onClose={() => setSheet(null)}
          onSave={saveChore}
          onDelete={deleteChore}
        />
      )}
    </div>
  );
}
