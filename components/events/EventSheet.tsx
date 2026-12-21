"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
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
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  const [title, setTitle] = useState(editing?.title ?? "");
  const [date, setDate] = useState<DateKey>(editing?.date ?? (target.mode === "new" ? target.date : today));
  const [allDay, setAllDay] = useState(editing?.all_day ?? false);
  const [time, setTime] = useState(
    editing ? toInputTime(editing.start_time) || "09:00" : defaultTime(date, today),
  );
  const [who, setWho] = useState<WhoKey>(editing?.who ?? "family");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dirty =
    title !== (editing?.title ?? "") ||
    who !== (editing?.who ?? "family") ||
    allDay !== (editing?.all_day ?? false) ||
    (editing !== null && (date !== editing.date || time !== (toInputTime(editing.start_time) || "09:00")));

  // Open as a modal (focus trap, Esc, inert page behind) and lock page scroll.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      // Leave the top layer properly before React removes the dialog, so the
      // page behind is never left inert (older Safari kept it blocked).
      if (dialog.open) dialog.close();
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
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
    setBusy(true);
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
      setBusy(false);
    }
  }

  async function remove() {
    if (!editing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onDelete(editing.id);
    } catch (err) {
      setError(`Couldn't delete: ${err instanceof Error ? err.message : "please try again"}`);
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        // Tapping the dimmed backdrop closes the sheet, unless something was typed.
        if (e.target === dialogRef.current && !dirty && !busy) onClose();
      }}
    >
      <form className={styles.sheet} onSubmit={submit} noValidate>
        <div className={styles.topBar}>
          <button type="button" className={styles.ghostButton} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <h2 id={titleId} className={styles.heading}>
            {editing ? "Edit event" : "New event"}
          </h2>
          <button type="submit" className={styles.saveButton} disabled={busy}>
            {busy && !confirmDelete ? "Saving…" : "Save"}
          </button>
        </div>

        <div className={styles.body}>
          <label className={styles.field}>
            <span className={styles.label}>What</span>
            <input
              className={styles.titleInput}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Swimming lessons"
              maxLength={200}
              autoFocus={!editing}
              autoComplete="off"
              enterKeyHint="done"
            />
          </label>

          <div className={styles.row}>
            <label className={styles.field}>
              <span className={styles.label}>Date</span>
              <input
                className={styles.input}
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </label>

            <div className={styles.field}>
              <span className={styles.label} id={`${titleId}-when`}>
                When
              </span>
              <div className={styles.segmented} role="radiogroup" aria-labelledby={`${titleId}-when`}>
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
            <label className={styles.field}>
              <span className={styles.label}>Start time</span>
              <input
                className={`${styles.input} ${styles.timeInput}`}
                type="time"
                value={time}
                step={300}
                onChange={(e) => setTime(e.target.value)}
                required
              />
            </label>
          )}

          <div className={styles.field}>
            <span className={styles.label} id={`${titleId}-who`}>
              Who
            </span>
            <div className={styles.whoGrid} role="radiogroup" aria-labelledby={`${titleId}-who`}>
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
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          {editing && (
            <button
              type="button"
              className={styles.deleteButton}
              data-confirm={confirmDelete || undefined}
              onClick={remove}
              disabled={busy}
            >
              {confirmDelete ? (busy ? "Deleting…" : "Tap again to delete") : "Delete event"}
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
