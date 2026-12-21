import type { Metadata } from "next";
import { HomeIcon } from "@/components/icons";
import { supabaseConfigured } from "@/lib/supabase/env";
import LoginForm from "./LoginForm";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "Sign in · Rock Family Hub",
};

export default function LoginPage() {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <div className={styles.logo} aria-hidden="true">
          <HomeIcon size={30} />
        </div>
        <h1 className={styles.title}>Rock Family Hub</h1>
        <p className={styles.subtitle}>Sign in with the household account.</p>
        {!supabaseConfigured && (
          <p className={styles.warning} role="status">
            Supabase isn&apos;t set up yet. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> to <code>.env.local</code>, then restart
            the dev server.
          </p>
        )}
        <LoginForm />
      </div>
    </main>
  );
}
