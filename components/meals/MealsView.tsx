"use client";

import { useMemo, useState } from "react";
import WeekNav from "@/components/WeekNav";
import {
  addDays,
  formatDayMonthShort,
  formatLongDay,
  weekDays,
  weekOf,
  WEEKDAYS_SHORT,
  type DateKey,
} from "@/lib/dates";
import { mealKey, MealTakenError, SLOT_LABEL, type Meal, type MealInput, type MealSlot } from "@/lib/meals";
import { addItemsToShopping, itemKey } from "@/lib/shopping";
import { useSwipe } from "@/lib/useSwipe";
import { useIdleReset } from "@/lib/kiosk";
import { useToday } from "@/lib/useToday";
import MealSheet from "./MealSheet";
import styles from "./MealsView.module.css";
import { useMealPlan } from "./useMealPlan";

/** A ticked ingredient: which meal it belongs to, and its name. */
type Selection = Record<string, { mealId: string; name: string }>;

const selectionKey = (mealId: string, name: string) => `${mealId}|${itemKey(name)}`;

function sentMessage(added: number, alreadyOn: number): string {
  if (added === 0) return "Those are all on the shopping list already.";
  const main = `Added ${added} to the shopping list.`;
  if (alreadyOn === 0) return main;
  return `${main} ${alreadyOn} ${alreadyOn === 1 ? "was" : "were"} already on it.`;
}

export default function MealsView({
  initialToday,
  initialMeals,
  initialError,
}: {
  initialToday: DateKey;
  initialMeals: Meal[];
  initialError: string | null;
}) {
  const today = useToday(initialToday);
  const [week, setWeek] = useState<DateKey>(() => weekOf(initialToday));

  // When Sunday rolls over to Monday, follow along if the old week was showing.
  const [lastToday, setLastToday] = useState(today);
  if (today !== lastToday) {
    setLastToday(today);
    if (week === weekOf(lastToday)) setWeek(weekOf(today));
  }

  const days = useMemo(() => weekDays(week), [week]);
  const { supabase, meals, error, load, save, remove } = useMealPlan({
    initialMeals,
    initialError,
    from: days[0],
    to: days[6],
  });

  const [editing, setEditing] = useState<{ date: DateKey; slot: MealSlot } | null>(null);
  const [selection, setSelection] = useState<Selection>({});
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  const showWeek = (next: DateKey) => {
    setWeek(next);
    void load(next, addDays(next, 6));
  };
  const swipe = useSwipe((direction) => showWeek(addDays(week, direction === "left" ? 7 : -7)));

  // Kiosk idle: drop any half-finished edit and picks, and show this week again.
  useIdleReset(() => {
    setEditing(null);
    setSelection({});
    setStatus("");
    showWeek(weekOf(today));
  });

  // Only count ticks whose ingredient still exists (a meal may have been edited since).
  const picked = useMemo(() => {
    const live = new Set<string>();
    for (const meal of Object.values(meals)) {
      for (const ing of meal.ingredients) live.add(selectionKey(meal.id, ing.name));
    }
    return Object.entries(selection).filter(([key]) => live.has(key)).map(([, v]) => v.name);
  }, [meals, selection]);

  const toggle = (meal: Meal, name: string) => {
    const key = selectionKey(meal.id, name);
    setSelection((prev) => {
      const next = { ...prev };
      if (next[key]) delete next[key];
      else next[key] = { mealId: meal.id, name };
      return next;
    });
    setStatus("");
  };

  const sendToShopping = async () => {
    if (picked.length === 0) {
      setStatus("Pick some ingredients first.");
      return;
    }
    setSending(true);
    try {
      const { added, alreadyOn } = await addItemsToShopping(supabase, picked, "meal");
      setSelection({});
      setStatus(sentMessage(added, alreadyOn));
    } catch {
      setStatus("Couldn't add them. Check the internet connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const editingMeal = editing ? (meals[mealKey(editing.date, editing.slot)] ?? null) : null;

  const saveMeal = async (input: MealInput) => {
    if (!editing) return;
    try {
      await save(editing.date, editing.slot, input, editingMeal?.id);
      setEditing(null);
    } catch (err) {
      if (err instanceof MealTakenError) {
        void load(days[0], days[6]);
        throw new Error(`Another device just planned this ${editing.slot}. Close this and check.`);
      }
      throw err;
    }
  };

  /** A planned lunch or dinner: label, Edit, name, note and selectable ingredients. */
  const renderMeal = (meal: Meal, label: string) => (
    <div key={meal.id} className={styles.meal} data-slot={meal.slot}>
      <div className={styles.mealHead}>
        <span className={styles.slotLabel}>{SLOT_LABEL[meal.slot]}</span>
        <button
          type="button"
          className={styles.edit}
          onClick={() => setEditing({ date: meal.date, slot: meal.slot })}
          aria-label={`Edit ${meal.slot} for ${label}: ${meal.name}`}
        >
          Edit
        </button>
      </div>
      <div className={styles.mealName}>{meal.name}</div>
      {meal.notes && <div className={styles.note}>{meal.notes}</div>}
      {meal.ingredients.length > 0 && (
        <div className={styles.ingredients} role="group" aria-label={`Ingredients for ${meal.name}`}>
          {meal.ingredients.map((ing) => (
            <button
              key={ing.id}
              type="button"
              className={styles.ingredient}
              aria-pressed={!!selection[selectionKey(meal.id, ing.name)]}
              onClick={() => toggle(meal, ing.name)}
            >
              {ing.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const deleteMeal = async () => {
    if (!editingMeal) return;
    await remove(editingMeal);
    setEditing(null);
  };

  return (
    <div className={styles.layout}>
      <WeekNav week={week} today={today} onChange={showWeek} />

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.grid} {...swipe}>
        {days.map((key, i) => {
          const lunch = meals[mealKey(key, "lunch")];
          const dinner = meals[mealKey(key, "dinner")];
          const label = formatLongDay(key);
          return (
            <section
              key={key}
              className={styles.day}
              data-today={key === today || undefined}
              aria-label={`${label}${key === today ? ", today" : ""}`}
            >
              <div className={styles.dayHead}>
                <span>{WEEKDAYS_SHORT[i]}</span>
                <span>{formatDayMonthShort(key)}</span>
              </div>

              {lunch && renderMeal(lunch, label)}

              {dinner ? (
                renderMeal(dinner, label)
              ) : (
                <button
                  type="button"
                  className={styles.planDinner}
                  onClick={() => setEditing({ date: key, slot: "dinner" })}
                  aria-label={`Plan dinner for ${label}`}
                >
                  + Plan dinner
                </button>
              )}

              {!lunch && (
                <button
                  type="button"
                  className={styles.addLunch}
                  onClick={() => setEditing({ date: key, slot: "lunch" })}
                  aria-label={`Add lunch for ${label}`}
                >
                  + Lunch
                </button>
              )}
            </section>
          );
        })}

        <section
          className={styles.selected}
          aria-labelledby="selected-heading"
          data-idle={(picked.length === 0 && !status) || undefined}
        >
          <h2 id="selected-heading" className={styles.selectedLabel}>
            Selected
          </h2>
          <div className={styles.count} aria-label={`${picked.length} ingredients selected`}>
            {picked.length}
          </div>
          <p className={styles.help}>Tap ingredients on any lunch or dinner, then send them to the shopping list.</p>
          <div className={styles.spacer} />
          <button type="button" className={styles.send} onClick={sendToShopping} disabled={sending}>
            {sending ? "Adding…" : "Add to shopping list"}
          </button>
          <p className={styles.status} role="status">
            {status}
          </p>
        </section>
      </div>

      {editing && (
        <MealSheet
          key={mealKey(editing.date, editing.slot)}
          date={editing.date}
          slot={editing.slot}
          meal={editingMeal}
          onClose={() => setEditing(null)}
          onSave={saveMeal}
          onDelete={deleteMeal}
        />
      )}
    </div>
  );
}
