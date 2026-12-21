"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/env";

export type LoginState = { error: string | null; email: string };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!supabaseConfigured) {
    return { error: "Supabase keys are missing from .env.local.", email };
  }
  if (!email || !password) {
    return { error: "Enter the household email and password.", email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    const message =
      error.code === "invalid_credentials"
        ? "That email and password don't match."
        : `Couldn't sign in: ${error.message}`;
    return { error: message, email };
  }

  redirect("/");
}
