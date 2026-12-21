"use client";

import { useId, useState } from "react";
import { CheckIcon } from "@/components/icons";
import Sheet, { DeleteButton, sheetStyles as sheet } from "@/components/sheet/Sheet";
import { melbourneNow, toInputTime, type DateKey } from "@/lib/dates";
import type { CalendarEvent, EventInput } from "@/lib/events";
import { WHO_KEYS, WHO_LABEL, type WhoKey } from "@/lib/people";
import styles from "./EventSheet.module.css";

export type SheetTarget = { mode: "new"; date: DateKey } | { mode: "edit"; event: CalendarEvent };

type Props = {
  target: SheetTarget;
  today: DateKey;
  onClose: () => void;
  onSave: (input: EventInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

/** A sensible start time for a new event: next whole hour today, else 9 am. */
function defaultTime(date: DateKey, today: DateKey): string {
  if (date !== today) return "09:00";
  const { hour } = melbourneNow();
  const next = Math.min(hour + 1, 23);
  return next < 9 ? "09:00" : `${String(next).padStart(2, "0")}:00`;
}

export default function EventSheet({ target, today, onClose, onSave, onDelete }: Props) {
  const editing = target.mode === "edit" ? target.event : null;
  const id = useId();

  const [title, setTitle] = useState(editing?.title ?? "");
  const [date, setDate] = useState<DateKey>(editing?.date ?? (target.mode === "new" ? target.date : today));
  const [allDay, setAllDay] = useState(editing?.all_day ?? false);
  const [time, setTime] = useState(
    editing ? toInputTime(editing.start_time) || "09:00" : defaultTime(date, today),
  );
  const [who, setWho] = useState<WhoKey>(editing?.who ?? "family");
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    title !== (editing?.title ?? "") ||
    who !== (editing?.who ?? "family") ||
    allDay !== (editing?.all_day ?? false) ||
    (editing !== null && (date !== editing.date || time !== (toInputTime(editing.start_time) || "09:00")));

  async function submit() {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Give the event a name.");
      return;
    }
    if (!date) {
      setError("Pick a date.");
      return;
    }
    if (!allDay && !time) {
      setError("Pick a start time, or switch to All day.");
      return;
    }
    setBusy("saving");
    setError(null);
    try {
      await onSave(
        {
          title: cleanTitle,
          date,
          all_day: allDay,
          start_time: allDay ? null : time,
          ...(allDay ? { end_time: null } : {}),
          who,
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

  return (
    <Sheet
      title={editing ? "Edit event" : "New event"}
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
          placeholder="e.g. Swimming lessons"
          maxLength={200}
          data-autofocus={!editing || undefined}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>

      <div className={styles.row}>
        <label className={sheet.field}>
          <span className={sheet.label}>Date</span>
          <input
            className={sheet.input}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </label>

        <div className={sheet.field}>
          <span className={sheet.label} id={`${id}-when`}>
            When
          </span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby={`${id}-when`}>
            <button
              type="button"
              role="radio"
              aria-checked={!allDay}
              className={styles.segment}
              onClick={() => setAllDay(false)}
            >
              At a time
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={allDay}
              className={styles.segment}
              onClick={() => setAllDay(true)}
            >
              All day
            </button>
          </div>
        </div>
      </div>

      {!allDay && (
        <label className={sheet.field}>
          <span className={sheet.label}>Start time</span>
          <input
            className={`${sheet.input} ${styles.timeInput}`}
            type="time"
            value={time}
            step={300}
            onChange={(e) => setTime(e.target.value)}
            required
          />
        </label>
      )}

      <div className={sheet.field}>
        <span className={sheet.label} id={`${id}-who`}>
          Who
        </span>
        <div className={styles.whoGrid} role="radiogroup" aria-labelledby={`${id}-who`}>
          {WHO_KEYS.map((key) => {
            const on = who === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={on}
                data-who={key}
                className={styles.whoChip}
                onClick={() => setWho(key)}
              >
                <span className={styles.whoMark} aria-hidden="true">
                  {on && <CheckIcon size={14} />}
                </span>
                {WHO_LABEL[key]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p className={sheet.error} role="alert">
          {error}
        </p>
      )}

      {editing && <DeleteButton label="Delete event" busy={busy !== null} onDelete={remove} />}
    </Sheet>
  );
}
