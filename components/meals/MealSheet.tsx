"use client";

import { useId, useState } from "react";
import { CloseIcon } from "@/components/icons";
import Sheet, { DeleteButton, sheetStyles as sheet } from "@/components/sheet/Sheet";
import { formatLongDay, type DateKey } from "@/lib/dates";
import {
  MAX_INGREDIENT_LENGTH,
  MAX_MEAL_LENGTH,
  SLOT_LABEL,
  type Meal,
  type MealInput,
  type MealSlot,
} from "@/lib/meals";
import { itemKey } from "@/lib/shopping";
import styles from "./MealSheet.module.css";

type Props = {
  date: DateKey;
  slot: MealSlot;
  meal: Meal | null;
  onClose: () => void;
  onSave: (input: MealInput) => Promise<void>;
  onDelete: () => Promise<void>;
};

const clean = (s: string) => s.trim().replace(/\s+/g, " ");

const PLACEHOLDER: Record<MealSlot, string> = {
  lunch: "e.g. Ham and salad wraps",
  dinner: "e.g. Spaghetti bolognese",
};

/** Add / edit a day's lunch or dinner and its ingredients. */
export default function MealSheet({ date, slot, meal, onClose, onSave, onDelete }: Props) {
  const slotLabel = SLOT_LABEL[slot];
  const id = useId();
  const [name, setName] = useState(meal?.name ?? "");
  const [notes, setNotes] = useState(meal?.notes ?? "");
  const [ingredients, setIngredients] = useState<string[]>(() => meal?.ingredients.map((i) => i.name) ?? []);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<"saving" | "deleting" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const original = meal?.ingredients.map((i) => i.name) ?? [];
  const dirty =
    name !== (meal?.name ?? "") ||
    notes !== (meal?.notes ?? "") ||
    draft.trim() !== "" ||
    ingredients.join("\n") !== original.join("\n");

  /** Add what's typed; "Chicken, rice, peas" adds three. Skips repeats. */
  const withDraft = (list: string[], text: string) => {
    const next = [...list];
    const seen = new Set(next.map(itemKey));
    for (const part of text.split(/[,\n]/)) {
      const item = clean(part).slice(0, MAX_INGREDIENT_LENGTH);
      if (item && !seen.has(itemKey(item))) {
        next.push(item);
        seen.add(itemKey(item));
      }
    }
    return next;
  };

  const addDraft = () => {
    if (!draft.trim()) return;
    setIngredients((list) => withDraft(list, draft));
    setDraft("");
  };

  async function submit() {
    const cleanName = clean(name);
    if (!cleanName) {
      setError(`Give the ${slot} a name.`);
      return;
    }
    setBusy("saving");
    setError(null);
    try {
      await onSave({
        name: cleanName,
        notes: clean(notes) || null,
        ingredients: withDraft(ingredients, draft), // Don't lose a half-typed ingredient.
      });
    } catch (err) {
      setError(`Couldn't save: ${err instanceof Error ? err.message : "please try again"}`);
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("deleting");
    setError(null);
    try {
      await onDelete();
    } catch (err) {
      setError(`Couldn't delete: ${err instanceof Error ? err.message : "please try again"}`);
      setBusy(null);
    }
  }

  return (
    <Sheet
      title={`${slotLabel} · ${formatLongDay(date)}`}
      dirty={dirty}
      busy={busy !== null}
      saving={busy === "saving"}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className={sheet.field}>
        <span className={sheet.label}>{slotLabel}</span>
        <input
          className={sheet.titleInput}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={PLACEHOLDER[slot]}
          maxLength={MAX_MEAL_LENGTH}
          data-autofocus={!meal || undefined}
          autoComplete="off"
          autoCapitalize="sentences"
          enterKeyHint="next"
        />
      </label>

      <label className={sheet.field}>
        <span className={sheet.label}>Note (optional)</span>
        <input
          className={sheet.input}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Eating out – nothing to buy"
          maxLength={200}
          autoComplete="off"
          autoCapitalize="sentences"
        />
      </label>

      <div className={sheet.field}>
        <label className={sheet.label} htmlFor={`${id}-ingredient`}>
          Ingredients (optional)
        </label>
        {ingredients.length > 0 && (
          <ul className={styles.chips} aria-label="Ingredients">
            {ingredients.map((item) => (
              <li key={item} className={styles.chip}>
                {item}
                <button
                  type="button"
                  className={styles.chipRemove}
                  onClick={() => setIngredients((list) => list.filter((i) => i !== item))}
                  aria-label={`Remove ${item}`}
                >
                  <CloseIcon size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.addRow}>
          <input
            id={`${id}-ingredient`}
            className={sheet.input}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              // Enter adds the ingredient rather than saving the whole sheet.
              if (e.key === "Enter") {
                e.preventDefault();
                addDraft();
              }
            }}
            placeholder="Add an ingredient, or several with commas"
            maxLength={MAX_INGREDIENT_LENGTH * 4}
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="enter"
          />
          <button type="button" className={styles.addButton} onClick={addDraft}>
            Add
          </button>
        </div>
      </div>

      {error && (
        <p className={sheet.error} role="alert">
          {error}
        </p>
      )}

      {meal && <DeleteButton label={`Remove this ${slot}`} busy={busy !== null} onDelete={remove} />}
    </Sheet>
  );
}
