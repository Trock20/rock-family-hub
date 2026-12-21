import styles from "./BillsView.module.css";

/** Shown for the moment the bills are loading. */
export default function BillsSkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <section className={styles.card}>
        <h2 className={styles.cardTitle}>Upcoming bills</h2>
        <p className={styles.cardSub}>Loading the bills…</p>
      </section>
    </div>
  );
}
