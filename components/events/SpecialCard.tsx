"use client";

import type { DayMark, SpecialDate } from "@/lib/specialDates";
import styles from "./SpecialCard.module.css";

const KIND_NAME: Record<DayMark["kind"], string> = {
  birthday: "Birthday",
  anniversary: "Anniversary",
  other: "Special date",
  holiday: "Public holiday",
};

/**
 * A birthday, anniversary, other special date or public holiday on a day.
 * Stored ones open for editing; public holidays are just shown.
 */
export default function SpecialCard({
  mark,
  onEdit,
  compact = false,
}: {
  mark: DayMark;
  onEdit?: (special: SpecialDate) => void;
  compact?: boolean;
}) {
  const body = (
    <>
      <span className={styles.icon} aria-hidden="true">
        {mark.icon}
      </span>
      <span className={styles.words}>
        <span className={styles.text}>{mark.text}</span>
        {!compact && <span className={styles.kind}>{KIND_NAME[mark.kind]}</span>}
      </span>
    </>
  );

  if (mark.special && onEdit) {
    const special = mark.special;
    return (
      <button
        type="button"
        className={styles.card}
        data-compact={compact || undefined}
        onClick={() => onEdit(special)}
        aria-label={`Edit ${KIND_NAME[mark.kind].toLowerCase()}: ${mark.text}`}
      >
        {body}
      </button>
    );
  }
  return (
    <div className={styles.card} data-compact={compact || undefined}>
      {body}
    </div>
  );
}
