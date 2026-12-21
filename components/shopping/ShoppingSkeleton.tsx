import styles from "./ShoppingView.module.css";

/** Shown for the moment the list is loading. */
export default function ShoppingSkeleton() {
  return (
    <div className={styles.layout} aria-busy="true">
      <section className={`${styles.card} ${styles.listCard}`}>
        <div className={styles.listHead}>
          <h2 className={styles.title}>Shopping list</h2>
        </div>
        <p className={styles.empty}>Loading the list…</p>
      </section>
      <section className={`${styles.card} ${styles.quickCard}`}>
        <h2 className={styles.quickTitle}>Quick add</h2>
      </section>
    </div>
  );
}
