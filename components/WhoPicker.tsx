"use client";

import { CheckIcon } from "@/components/icons";
import { WHO_KEYS, WHO_LABEL, type WhoKey } from "@/lib/people";
import styles from "./WhoPicker.module.css";

/** Pick who something is for: the six colour-coded people/groups. */
export default function WhoPicker({
  value,
  onChange,
  labelledBy,
}: {
  value: WhoKey;
  onChange: (who: WhoKey) => void;
  labelledBy: string;
}) {
  return (
    <div className={styles.grid} role="radiogroup" aria-labelledby={labelledBy}>
      {WHO_KEYS.map((key) => {
        const on = value === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={on}
            data-who={key}
            className={styles.chip}
            onClick={() => onChange(key)}
          >
            <span className={styles.mark} aria-hidden="true">
              {on && <CheckIcon size={14} />}
            </span>
            {WHO_LABEL[key]}
          </button>
        );
      })}
    </div>
  );
}
