import Link from "next/link";
import styles from "@/components/ComingSoon.module.css";

// Deliberately not in the rail, so nobody signs the kitchen iPad out by accident.
// Open /signout directly when you need it.
export default function SignOutPage() {
  return (
    <div className={styles.card}>
      <form action="/auth/signout" method="post" className={styles.inner}>
        <h2 className={styles.title}>Sign out of this device?</h2>
        <p className={styles.blurb}>You&apos;ll need the household email and password to sign back in.</p>
        <button type="submit" className={styles.back}>
          Sign out
        </button>
        <Link href="/" className={styles.blurb}>
          Cancel
        </Link>
      </form>
    </div>
  );
}
