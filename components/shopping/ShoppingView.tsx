"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CloseIcon } from "@/components/icons";
import {
  itemKey,
  MAX_ITEM_LENGTH,
  MAX_OPTION_LENGTH,
  type QuickOption,
  type ShoppingItem,
} from "@/lib/shopping";
import { useIdleReset } from "@/lib/kiosk";
import styles from "./ShoppingView.module.css";
import { useQuickOptions } from "./useQuickOptions";
import { useShoppingList } from "./useShoppingList";

export default function ShoppingView({
  initialItems,
  initialOptions,
  initialError,
}: {
  initialItems: ShoppingItem[];
  /** null when the quick_add_items table doesn't exist yet. */
  initialOptions: QuickOption[] | null;
  initialError: string | null;
}) {
  const { toBuy, got, error, add, setDone, clearGot } = useShoppingList(initialItems, initialError);
  const quick = useQuickOptions(initialOptions);
  const [editingQuick, setEditingQuick] = useState(false);
  const [newOption, setNewOption] = useState<string | null>(null); // null = form closed
  const [savingOption, setSavingOption] = useState(false);

  const saveOption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOption?.trim() || savingOption) return;
    setSavingOption(true);
    try {
      await quick.addOption(newOption);
      setNewOption(null);
    } catch {
      // The message is shown on the card; keep the text so it can be retried.
    } finally {
      setSavingOption(false);
    }
  };
  const [draft, setDraft] = useState("");

  // Kiosk idle: close the add-option form and edit mode, drop a half-typed item.
  useIdleReset(() => {
    setNewOption(null);
    setEditingQuick(false);
    setDraft("");
  });
  const inputRef = useRef<HTMLInputElement>(null);

  // Briefly highlight an item that was added (or was already on the list).
  const [flash, setFlash] = useState<{ id: string; n: number } | null>(null);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 1500);
    return () => clearTimeout(t);
  }, [flash]);

  const addAndFlash = async (name: string, source: ShoppingItem["source"]) => {
    const item = await add(name, source);
    if (item) setFlash((f) => ({ id: item.id, n: (f?.n ?? 0) + 1 }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = draft;
    if (!name.trim()) {
      inputRef.current?.focus();
      return;
    }
    setDraft(""); // Clear straight away so the next item can be typed.
    try {
      await addAndFlash(name, "manual");
    } catch {
      setDraft(name); // Put it back if it didn't save.
    }
    inputRef.current?.focus();
  };

  const onList = new Set(toBuy.map((i) => itemKey(i.name)));

  return (
    <div className={styles.layout}>
      <section className={`${styles.card} ${styles.listCard}`} aria-labelledby="shopping-title">
        <div className={styles.listHead}>
          <h2 id="shopping-title" className={styles.title}>
            Shopping list
          </h2>
          <span className={styles.count}>{toBuy.length} to get</span>
        </div>

        <form className={styles.addForm} onSubmit={submit}>
          <label htmlFor="add-item" className="visually-hidden">
            Add an item
          </label>
          <input
            ref={inputRef}
            id="add-item"
            className={styles.addInput}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add an item…"
            maxLength={MAX_ITEM_LENGTH}
            autoComplete="off"
            autoCapitalize="sentences"
            enterKeyHint="done"
          />
          <button type="submit" className={styles.addButton}>
            Add
          </button>
        </form>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.scroll}>
          {toBuy.length === 0 ? (
            <p className={styles.empty}>Nothing on the list. Add something above or tap a quick add.</p>
          ) : (
            <ul className={styles.list}>
              {toBuy.map((item) => (
                <li
                  // A fresh key re-mounts the row, so the highlight replays on a repeat add.
                  key={flash?.id === item.id ? `${item.id}-${flash.n}` : item.id}
                  data-flash={flash?.id === item.id || undefined}
                  className={styles.row}
                >
                  <button
                    type="button"
                    className={styles.tick}
                    onClick={() => void setDone(item, true)}
                    aria-label={`Got ${item.name}`}
                  >
                    <span className={styles.circle} />
                  </button>
                  <span className={styles.name}>{item.name}</span>
                </li>
              ))}
            </ul>
          )}

          {got.length > 0 && (
            <>
              <div className={styles.gotHead}>
                <span className={styles.gotLabel}>Got it · {got.length}</span>
                <button type="button" className={styles.clear} onClick={() => void clearGot()}>
                  Clear
                </button>
              </div>
              <ul className={styles.list}>
                {got.map((item) => (
                  <li key={item.id} className={`${styles.row} ${styles.gotRow}`}>
                    <button
                      type="button"
                      className={styles.tick}
                      onClick={() => void setDone(item, false)}
                      aria-label={`Put ${item.name} back on the list`}
                    >
                      <span className={styles.circle}>
                        <CheckIcon size={14} />
                      </span>
                    </button>
                    <span className={styles.name}>{item.name}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      <section className={`${styles.card} ${styles.quickCard}`} aria-labelledby="quick-title">
        <div className={styles.quickHead}>
          <h2 id="quick-title" className={styles.quickTitle}>
            Quick add
          </h2>
          {quick.saved && quick.options.length > 0 && (
            <button
              type="button"
              className={styles.clear}
              aria-pressed={editingQuick}
              onClick={() => {
                setEditingQuick((v) => !v);
                setNewOption(null);
              }}
            >
              {editingQuick ? "Done" : "Edit"}
            </button>
          )}
        </div>

        {editingQuick && <p className={styles.hint}>Tap an option to remove it from quick add.</p>}

        <div className={styles.chips}>
          {quick.options.map((option) => {
            if (editingQuick) {
              return (
                <button
                  key={option.id}
                  type="button"
                  className={styles.chip}
                  data-remove
                  onClick={() => void quick.removeOption(option)}
                  aria-label={`Remove ${option.name} from quick add`}
                >
                  {option.name} <CloseIcon size={14} />
                </button>
              );
            }
            const on = onList.has(itemKey(option.name));
            return (
              <button
                key={option.id}
                type="button"
                className={styles.chip}
                data-on={on || undefined}
                onClick={() => void addAndFlash(option.name, "quick").catch(() => {})}
                aria-label={on ? `${option.name} is on the list` : `Add ${option.name}`}
              >
                {on ? <CheckIcon size={14} /> : "+"} {option.name}
              </button>
            );
          })}

          {quick.saved && !editingQuick && newOption === null && (
            <button type="button" className={styles.addOption} onClick={() => setNewOption("")}>
              + Add option
            </button>
          )}
        </div>

        {newOption !== null && (
          <form className={styles.optionForm} onSubmit={saveOption}>
            <label htmlFor="new-option" className="visually-hidden">
              New quick add option
            </label>
            <input
              id="new-option"
              className={styles.addInput}
              value={newOption}
              onChange={(e) => setNewOption(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") setNewOption(null);
              }}
              placeholder="e.g. Cheese"
              maxLength={MAX_OPTION_LENGTH}
              autoComplete="off"
              autoCapitalize="sentences"
              enterKeyHint="done"
              autoFocus
            />
            <button type="submit" className={styles.addButton} disabled={savingOption}>
              Save
            </button>
            <button type="button" className={styles.cancel} onClick={() => setNewOption(null)}>
              Cancel
            </button>
          </form>
        )}

        {quick.error && (
          <p className={styles.error} role="alert">
            {quick.error}
          </p>
        )}
        {!quick.saved && (
          <p className={styles.hint}>
            To add your own options, run supabase/migrations/0003_quick_add.sql in the Supabase SQL editor.
          </p>
        )}

        <p className={styles.note}>
          Ingredients picked on the Meals screen land here too. The same list opens on both your phones.
        </p>
      </section>
    </div>
  );
}
