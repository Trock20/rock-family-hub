"use client";

import { useId, useState } from "react";
import Sheet, { DeleteButton, sheetStyles as sheet } from "@/components/sheet/Sheet";
import WhoPicker from "@/components/WhoPicker";
import {
  FREQUENCY_LABEL,
  isoWeekday,
  MAX_CHORE_LENGTH,
  type Chore,
  type ChoreInput,
  type ChoreKind,
  type Frequency,
} from "@/lib/chores";
import { addDays, formatDayMonthShort, parseKey, toInputTime, weekOf, type DateKey } from "@/lib/dates";
import type { WhoKey } from "@/lib/people";
import styles from "./ChoreSheet.module.css";

export type ChoreTarget = { mode: "new"; kind: ChoreKind } | { mode: "edit"; chore: Chore };

type Props = {
  target: ChoreTarget;
  today: DateKey;
  onClose: () => void;
  onSave: (input: ChoreInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FREQUENCIES: Frequency[] = ["daily", "weekly", "fortnightly"];
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** Is today's week one of a fortnightly chore's "on" weeks? */
function onThisWeek(anchor: DateKey | null, today: DateKey): boolean {
  if (!anchor) return true;
  const weeks = Math.round((parseKey(weekOf(today)).getTime() - parseKey(weekOf(anchor)).getTime()) / WEEK_MS);
  return weeks % 2 === 0;
}

export default function ChoreSheet({ target, today, onClose, onSave, onDelete }: Props) {
  const editing = target.mode === "edit" ? target.chore : null;
  const id = useId();

  const [title, setTitle] = useState(editing?.title ?? "");
  const [who, setWho] = useState<WhoKey>(editing?.who ?? "family");
  const [kind, setKind] = useState<ChoreKind>(editing?.kind ?? (target.mode === "new" ? target.kind : "scheduled"));
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? "weekly");
  const [days, setDays] = useState<number[]>(editing?.days_of_week ?? [isoWeekday(today)]);
  const [thisWeek, setThisWeek] = useState(() => onThisWeek(editing?.anchor_date ?? null, today));
  const [time, setTime] = useState(toInputTime(editing?.due_time));
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    title !== (editing?.title ?? "") ||
    who !== (editing?.who ?? "family") ||
    (editing !== null &&
      (kind !== editing.kind ||
        frequency !== (editing.frequency ?? "weekly") ||
        days.join() !== (editing.days_of_week ?? []).join() ||
        time !== toInputTime(editing.due_time)));

  const toggleDay = (day: number) =>
    setDays((list) => (list.includes(day) ? list.filter((d) => d !== day) : [...list, day].sort((a, b) => a - b)));

  const firstWeek = thisWeek ? weekOf(today) : addDays(weekOf(today), 7);

  async function submit() {
    const cleanTitle = title.trim().replace(/\s+/g, " ");
    if (!cleanTitle) {
      setError("Give the chore a name.");
      return;
    }
    const repeating = kind === "scheduled";
    if (repeating && frequency !== "daily" && days.length === 0) {
      setError("Pick at least one day.");
      return;
    }

    // Weekly / daily count from when they were set up; keep that when editing.
    let anchor: DateKey | null = null;
    if (repeating) {
      if (frequency === "fortnightly") anchor = firstWeek;
      else if (editing?.kind === "scheduled" && editing.frequency !== "fortnightly" && editing.anchor_date) {
        anchor = editing.anchor_date < today ? editing.anchor_date : today;
      } else anchor = today;
    }

    setBusy("saving");
    setError(null);
    try {
      await onSave(
        {
          title: cleanTitle,
          who,
          kind,
          frequency: repeating ? frequency : null,
          days_of_week: repeating && frequency !== "daily" ? days : null,
          anchor_date: anchor,
          due_time: repeating && time ? time : null,
        },
        editing?.id,
      );
    } catch (err) {
      setError(`Couldn't save: ${err instanceof Error ? err.message : "please try again"}`);
      setBusy(null);
    }
  }

  async function remove() {
    if (!editing) return;
    setBusy("deleting");
    setError(null);
    try {
      await onDelete(editing.id);
    } catch (err) {
      setError(`Couldn't delete: ${err instanceof Error ? err.message : "please try again"}`);
      setBusy(null);
    }
  }

  const sheetTitle = editing ? "Edit chore" : kind === "one_off" ? "New one-off job" : "New chore";

  return (
    <Sheet
      title={sheetTitle}
      dirty={dirty}
      busy={busy !== null}
      saving={busy === "saving"}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className={sheet.field}>
        <span className={sheet.label}>What</span>
        <input
          className={sheet.titleInput}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === "one_off" ? "e.g. Fix the side-gate latch" : "e.g. Bins out – recycling"}
          maxLength={MAX_CHORE_LENGTH}
          data-autofocus={!editing || undefined}
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="done"
        />
      </label>

      <div className={sheet.field}>
        <span className={sheet.label} id={`${id}-who`}>
          Who
        </span>
        <WhoPicker value={who} onChange={setWho} labelledBy={`${id}-who`} />
      </div>

      <div className={sheet.field}>
        <span className={sheet.label} id={`${id}-kind`}>
          Type
        </span>
        <div className={sheet.segmented} role="radiogroup" aria-labelledby={`${id}-kind`}>
          <button
            type="button"
            role="radio"
            aria-checked={kind === "scheduled"}
            className={sheet.segment}
            onClick={() => setKind("scheduled")}
          >
            Repeats
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={kind === "one_off"}
            className={sheet.segment}
            onClick={() => setKind("one_off")}
          >
            One-off
          </button>
        </div>
      </div>

      {kind === "scheduled" && (
        <>
          <div className={sheet.field}>
            <span className={sheet.label} id={`${id}-often`}>
              How often
            </span>
            <div className={sheet.segmented} role="radiogroup" aria-labelledby={`${id}-often`}>
              {FREQUENCIES.map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={frequency === f}
                  className={sheet.segment}
                  onClick={() => setFrequency(f)}
                >
                  {FREQUENCY_LABEL[f]}
                </button>
              ))}
            </div>
          </div>

          {frequency !== "daily" && (
            <div className={sheet.field}>
              <span className={sheet.label} id={`${id}-days`}>
                On
              </span>
              <div className={styles.days} role="group" aria-labelledby={`${id}-days`}>
                {DAYS.map((name, i) => (
                  <button
                    key={name}
                    type="button"
                    className={styles.day}
                    aria-pressed={days.includes(i + 1)}
                    onClick={() => toggleDay(i + 1)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {frequency === "fortnightly" && (
            <div className={sheet.field}>
              <span className={sheet.label} id={`${id}-weeks`}>
                Starting
              </span>
              <div className={sheet.segmented} role="radiogroup" aria-labelledby={`${id}-weeks`}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={thisWeek}
                  className={sheet.segment}
                  onClick={() => setThisWeek(true)}
                >
                  This week
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!thisWeek}
                  className={sheet.segment}
                  onClick={() => setThisWeek(false)}
                >
                  Next week
                </button>
              </div>
              <p className={sheet.hint}>
                The week of {formatDayMonthShort(firstWeek)}, then every other week. For bins that alternate, make
                one chore starting this week and one starting next week.
              </p>
            </div>
          )}

          <div className={sheet.field}>
            <label className={sheet.label} htmlFor={`${id}-time`}>
              Time (optional)
            </label>
            <div className={styles.timeRow}>
              <input
                id={`${id}-time`}
                className={`${sheet.input} ${styles.timeInput}`}
                type="time"
                value={time}
                step={300}
                onChange={(e) => setTime(e.target.value)}
              />
              {time && (
                <button type="button" className={styles.clearTime} onClick={() => setTime("")}>
                  No time
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {kind === "one_off" && (
        <p className={sheet.hint}>Shows on the list until it&apos;s ticked, then drops off the next day.</p>
      )}

      {error && (
        <p className={sheet.error} role="alert">
          {error}
        </p>
      )}

      {editing && <DeleteButton label="Delete chore" busy={busy !== null} onDelete={remove} />}
    </Sheet>
  );
}
