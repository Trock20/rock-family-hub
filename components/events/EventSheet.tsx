"use client";

import { useId, useState } from "react";
import Sheet, { DeleteButton, sheetStyles as sheet } from "@/components/sheet/Sheet";
import WhoPicker from "@/components/WhoPicker";
import KindSwitch from "./KindSwitch";
import { melbourneNow, toInputTime, type DateKey } from "@/lib/dates";
import { eventEnd, type CalendarEvent, type EventInput } from "@/lib/events";
import type { WhoKey } from "@/lib/people";
import styles from "./EventSheet.module.css";

export type SheetTarget = { mode: "new"; date: DateKey } | { mode: "edit"; event: CalendarEvent };

type Props = {
  target: SheetTarget;
  today: DateKey;
  onClose: () => void;
  onSave: (input: EventInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  /** For a new one: switch the sheet to a special date (birthday, anniversary…). */
  onSwitchToSpecial?: () => void;
};

/** A sensible start time for a new event: next whole hour today, else 9 am. */
function defaultTime(date: DateKey, today: DateKey): string {
  if (date !== today) return "09:00";
  const { hour } = melbourneNow();
  const next = Math.min(hour + 1, 23);
  return next < 9 ? "09:00" : `${String(next).padStart(2, "0")}:00`;
}

export default function EventSheet({ target, today, onClose, onSave, onDelete, onSwitchToSpecial }: Props) {
  const editing = target.mode === "edit" ? target.event : null;
  const id = useId();

  const [title, setTitle] = useState(editing?.title ?? "");
  const [date, setDate] = useState<DateKey>(editing?.date ?? (target.mode === "new" ? target.date : today));
  const [allDay, setAllDay] = useState(editing?.all_day ?? false);
  // Last day for a multi-day all-day event (the same as the date for a single day).
  const [end, setEnd] = useState<DateKey>(editing ? eventEnd(editing) : date);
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
    (editing !== null &&
      (date !== editing.date ||
        end !== eventEnd(editing) ||
        time !== (toInputTime(editing.start_time) || "09:00")));

  /** Moving the start past the end drags the end along. */
  const changeDate = (next: DateKey) => {
    setDate(next);
    if (next && end < next) setEnd(next);
  };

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
          end_date: allDay && end > date ? end : null,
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
      {onSwitchToSpecial && <KindSwitch value="event" onChange={onSwitchToSpecial} />}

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
            onChange={(e) => changeDate(e.target.value)}
            required
          />
        </label>

        <div className={sheet.field}>
          <span className={sheet.label} id={`${id}-when`}>
            When
          </span>
          <div className={sheet.segmented} role="radiogroup" aria-labelledby={`${id}-when`}>
            <button
              type="button"
              role="radio"
              aria-checked={!allDay}
              className={sheet.segment}
              onClick={() => setAllDay(false)}
            >
              At a time
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={allDay}
              className={sheet.segment}
              onClick={() => setAllDay(true)}
            >
              All day
            </button>
          </div>
        </div>
      </div>

      {allDay && (
        <label className={sheet.field}>
          <span className={sheet.label}>Ends</span>
          <input
            className={`${sheet.input} ${styles.timeInput}`}
            type="date"
            value={end}
            min={date}
            onChange={(e) => setEnd(e.target.value && e.target.value >= date ? e.target.value : date)}
          />
          <span className={sheet.hint}>Leave it on the same day for a one-day event; pick a later day for a holiday or trip.</span>
        </label>
      )}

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
        <WhoPicker value={who} onChange={setWho} labelledBy={`${id}-who`} />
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
