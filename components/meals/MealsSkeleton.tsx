import navStyles from "@/components/WeekNav.module.css";
import { WEEKDAYS_SHORT } from "@/lib/dates";
import styles from "./MealsView.module.css";

/** Shown for the moment the meal plan is loading. */
export default function MealsSkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <div className={navStyles.toolbar}>
        <h2 className={navStyles.range}>Loading the meal plan…</h2>
      </div>
      <div className={styles.grid}>
        {WEEKDAYS_SHORT.map((d) => (
          <div key={d} className={styles.day}>
            <div className={styles.dayHead}>
              <span>{d}</span>
            </div>
          </div>
        ))}
        <div className={styles.selected} />
      </div>
    </div>
  );
}
