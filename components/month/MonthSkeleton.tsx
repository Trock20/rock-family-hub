import styles from "./MonthView.module.css";

/** Shown for the moment the month's events are loading. */
export default function MonthSkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <section className={styles.calendar}>
        <div className={styles.calHeader}>
          <h2 className={styles.monthTitle}>&nbsp;</h2>
        </div>
        <div className={styles.loading}>Loading the calendar…</div>
      </section>
      <aside className={styles.panel} />
    </div>
  );
}
