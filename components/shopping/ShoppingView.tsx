"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { itemKey, MAX_ITEM_LENGTH, QUICK_ADD, type ShoppingItem } from "@/lib/shopping";
import styles from "./ShoppingView.module.css";
import { useShoppingList } from "./useShoppingList";

export default function ShoppingView({
  initialItems,
  initialError,
}: {
  initialItems: ShoppingItem[];
  initialError: string | null;
}) {
  const { toBuy, got, error, add, setDone, clearGot } = useShoppingList(initialItems, initialError);
  const [draft, setDraft] = useState("");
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
        <h2 id="quick-title" className={styles.quickTitle}>
          Quick add
        </h2>
        <div className={styles.chips}>
          {QUICK_ADD.map((name) => {
            const on = onList.has(itemKey(name));
            return (
              <button
                key={name}
                type="button"
                className={styles.chip}
                data-on={on || undefined}
                onClick={() => void addAndFlash(name, "quick").catch(() => {})}
                aria-label={on ? `${name} is on the list` : `Add ${name}`}
              >
                {on ? <CheckIcon size={14} /> : "+"} {name}
              </button>
            );
          })}
        </div>
        <p className={styles.note}>
          Ingredients picked on the Meals screen land here too. The same list opens on both your phones.
        </p>
      </section>
    </div>
  );
}
