import styles from "./TodayView.module.css";

/** Shown for the moment today's plan is loading. */
export default function TodaySkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <div className={styles.columns}>
        <section className={`${styles.card} ${styles.plan}`}>
          <h2 className={styles.planTitle}>Today&apos;s plan</h2>
          <p className={styles.empty}>Loading today…</p>
        </section>
        <div className={styles.side}>
          <section className={`${styles.card} ${styles.dinner}`}>
            <h2 className={styles.eyebrow}>Tonight&apos;s dinner</h2>
          </section>
          <section className={`${styles.card} ${styles.chores}`}>
            <h2 className={styles.sideTitle}>Chores today</h2>
          </section>
          <section className={`${styles.card} ${styles.bills}`}>
            <h2 className={styles.sideTitle}>Bills due soon</h2>
          </section>
        </div>
      </div>
    </div>
  );
}
