import Link from "next/link";
import styles from "./ComingSoon.module.css";

export default function ComingSoon({ name, blurb }: { name: string; blurb: string }) {
  return (
    <div className={styles.card}>
      <div className={styles.inner}>
        <div className={styles.badge}>Coming soon</div>
        <h2 className={styles.title}>{name}</h2>
        <p className={styles.blurb}>{blurb}</p>
        <Link href="/" className={styles.back}>
          Back to Month
        </Link>
      </div>
    </div>
  );
}
