import styles from "./ChoresView.module.css";

/** Shown for the moment the chores are loading. */
export default function ChoresSkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <div className={styles.columns}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Scheduled</h2>
          <p className={styles.cardSub}>Loading the chores…</p>
        </section>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>One-off</h2>
        </section>
      </div>
    </div>
  );
}
