"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";
import { addDays, formatWeekRange, parseKey, weekOf, type DateKey } from "@/lib/dates";
import styles from "./WeekNav.module.css";

export { styles as weekNavStyles };

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** "This week", "Next week" or "Last week" when the shown week is close by. */
function relativeWeek(week: DateKey, currentWeek: DateKey): string | null {
  const diff = Math.round((parseKey(week).getTime() - parseKey(currentWeek).getTime()) / WEEK_MS);
  if (diff === 0) return "This week";
  if (diff === 1) return "Next week";
  if (diff === -1) return "Last week";
  return null;
}

/** Date range of the shown week, with previous / Today / next buttons. */
export default function WeekNav({
  week,
  today,
  onChange,
}: {
  week: DateKey;
  today: DateKey;
  onChange: (week: DateKey) => void;
}) {
  const relative = relativeWeek(week, weekOf(today));
  return (
    <div className={styles.toolbar}>
      <h2 className={styles.range} aria-live="polite">
        {formatWeekRange(week)}
        {relative && <span className={styles.relative}>{relative}</span>}
      </h2>
      <div className={styles.navButtons}>
        <button
          type="button"
          className={styles.iconButton}
          onClick={() => onChange(addDays(week, -7))}
          aria-label="Previous week"
        >
          <ChevronLeftIcon size={18} />
        </button>
        <button type="button" className={styles.todayButton} onClick={() => onChange(weekOf(today))}>
          Today
        </button>
        <button
          type="button"
          className={styles.iconButton}
          onClick={() => onChange(addDays(week, 7))}
          aria-label="Next week"
        >
          <ChevronRightIcon size={18} />
        </button>
      </div>
    </div>
  );
}
