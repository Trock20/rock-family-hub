import navStyles from "@/components/WeekNav.module.css";
import { WEEKDAYS_SHORT } from "@/lib/dates";
import styles from "./WeekView.module.css";

/** Shown for the moment the week's events are loading. */
export default function WeekSkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <div className={navStyles.toolbar}>
        <h2 className={navStyles.range}>Loading the week…</h2>
      </div>
      <div className={styles.columns}>
        {WEEKDAYS_SHORT.map((d, i) => (
          <div key={d} className={styles.column} data-weekend={i >= 5 || undefined}>
            <div className={styles.dayHead}>
              <span className={styles.dow}>{d}</span>
              <span className={styles.num}>&nbsp;</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
