"use client";

import { useId, useState } from "react";
import Sheet, { DeleteButton, sheetStyles as sheet } from "@/components/sheet/Sheet";
import type { DateKey } from "@/lib/dates";
import {
  MAX_SPECIAL_NAME,
  SPECIAL_ICON,
  SPECIAL_KIND_LABEL,
  SPECIAL_KINDS,
  specialText,
  type SpecialDate,
  type SpecialInput,
  type SpecialKind,
} from "@/lib/specialDates";
import KindSwitch from "./KindSwitch";
import styles from "./SpecialDateSheet.module.css";

export type SpecialTarget = { mode: "special-new"; date: DateKey } | { mode: "special-edit"; special: SpecialDate };

type Props = {
  target: SpecialTarget;
  today: DateKey;
  onClose: () => void;
  onSave: (input: SpecialInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  /** For a new one: switch the sheet back to a normal event. */
  onSwitchToEvent?: () => void;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const PLACEHOLDER: Record<SpecialKind, string> = {
  birthday: "e.g. Laura",
  anniversary: "e.g. Tom & Laura's wedding",
  other: "e.g. Grand Final Friday",
};

const YEAR_LABEL: Record<SpecialKind, string> = {
  birthday: "Year born (optional)",
  anniversary: "Year it started (optional)",
  other: "Year",
};

/** Add / edit a birthday, anniversary or other special date. No person, no time. */
export default function SpecialDateSheet({ target, today, onClose, onSave, onDelete, onSwitchToEvent }: Props) {
  const editing = target.mode === "special-edit" ? target.special : null;
  const id = useId();
  const startDate = target.mode === "special-new" ? target.date : null;

  const [kind, setKind] = useState<SpecialKind>(editing?.kind ?? "birthday");
  const [name, setName] = useState(editing?.name ?? "");
  const [month, setMonth] = useState(editing?.month ?? Number(startDate?.slice(5, 7) ?? 1));
  const [day, setDay] = useState(editing?.day ?? Number(startDate?.slice(8, 10) ?? 1));
  const [yearly, setYearly] = useState(editing?.repeats_yearly ?? true);
  const [yearText, setYearText] = useState(
    editing?.year ? String(editing.year) : "",
  );
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Birthdays and anniversaries always repeat; "Other" can be once only.
  const repeats = kind === "other" ? yearly : true;
  const showYear = kind !== "other" || !repeats;
  const thisYear = Number((startDate ?? today).slice(0, 4));

  const dirty =
    name !== (editing?.name ?? "") ||
    kind !== (editing?.kind ?? "birthday") ||
    (editing !== null &&
      (month !== editing.month ||
        day !== editing.day ||
        repeats !== editing.repeats_yearly ||
        yearText !== (editing.year ? String(editing.year) : "")));

  const changeMonth = (next: number) => {
    setMonth(next);
    if (day > DAYS_IN_MONTH[next - 1]) setDay(DAYS_IN_MONTH[next - 1]);
  };

  const parsedYear = yearText.trim() ? Number(yearText.trim()) : null;
  const preview =
    name.trim() &&
    specialText({ kind, name: name.trim(), year: parsedYear, repeats_yearly: repeats }, repeats ? thisYear : parsedYear ?? thisYear);

  async function submit() {
    const cleanName = name.trim().replace(/\s+/g, " ");
    if (!cleanName) {
      setError(kind === "birthday" ? "Whose birthday is it?" : "Give it a name.");
      return;
    }
    if (parsedYear !== null && (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2200)) {
      setError("The year should be four digits, like 1990.");
      return;
    }
    if (!repeats && parsedYear === null) {
      setError("Add the year it happens, or choose Every year.");
      return;
    }
    setBusy("saving");
    setError(null);
    try {
      await onSave(
        {
          kind,
          name: cleanName,
          month,
          day,
          year: showYear ? parsedYear : null,
          repeats_yearly: repeats,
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
      title={editing ? "Edit special date" : "New special date"}
      dirty={dirty}
      busy={busy !== null}
      saving={busy === "saving"}
      onClose={onClose}
      onSubmit={submit}
    >
      {onSwitchToEvent && <KindSwitch value="special" onChange={onSwitchToEvent} />}

      <div className={sheet.field}>
        <span className={sheet.label} id={`${id}-kind`}>
          Type
        </span>
        <div className={sheet.segmented} role="radiogroup" aria-labelledby={`${id}-kind`}>
          {SPECIAL_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              className={sheet.segment}
              onClick={() => setKind(k)}
            >
              <span aria-hidden="true">{SPECIAL_ICON[k]}</span> {SPECIAL_KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>

      <label className={sheet.field}>
        <span className={sheet.label}>{kind === "birthday" ? "Whose birthday" : "Name"}</span>
        <input
          className={sheet.titleInput}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={PLACEHOLDER[kind]}
          maxLength={MAX_SPECIAL_NAME}
          data-autofocus={!editing || undefined}
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
        />
      </label>

      <div className={styles.dateRow}>
        <label className={sheet.field}>
          <span className={sheet.label}>Day</span>
          <select className={`${sheet.input} ${styles.select}`} value={day} onChange={(e) => setDay(Number(e.target.value))}>
            {Array.from({ length: DAYS_IN_MONTH[month - 1] }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <label className={sheet.field}>
          <span className={sheet.label}>Month</span>
          <select className={`${sheet.input} ${styles.select}`} value={month} onChange={(e) => changeMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
        </label>
      </div>

      {kind === "other" && (
        <div className={sheet.field}>
          <span className={sheet.label} id={`${id}-repeat`}>
            Repeats
          </span>
          <div className={sheet.segmented} role="radiogroup" aria-labelledby={`${id}-repeat`}>
            <button type="button" role="radio" aria-checked={yearly} className={sheet.segment} onClick={() => setYearly(true)}>
              Every year
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={!yearly}
              className={sheet.segment}
              onClick={() => {
                setYearly(false);
                if (!yearText) setYearText(String(thisYear));
              }}
            >
              Just once
            </button>
          </div>
        </div>
      )}

      {showYear && (
        <label className={sheet.field}>
          <span className={sheet.label}>{YEAR_LABEL[kind]}</span>
          <input
            className={`${sheet.input} ${styles.year}`}
            value={yearText}
            onChange={(e) => setYearText(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder={kind === "other" ? String(thisYear) : "e.g. 1990"}
            inputMode="numeric"
            autoComplete="off"
          />
        </label>
      )}

      {preview && (
        <p className={sheet.hint}>
          Shows as: {SPECIAL_ICON[kind]} {preview}
        </p>
      )}

      {error && (
        <p className={sheet.error} role="alert">
          {error}
        </p>
      )}

      {editing && <DeleteButton label="Delete special date" busy={busy !== null} onDelete={remove} />}
    </Sheet>
  );
}
