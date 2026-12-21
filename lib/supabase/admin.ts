import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

/**
 * A Supabase client that uses the project's secret key, so it can read past
 * Row Level Security. For server code that has no household session (the
 * widget summary). Never import this into anything that reaches a browser:
 * the "server-only" import above makes the build fail if that ever happens.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
