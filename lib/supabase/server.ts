import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";

/** Supabase client for Server Components, Server Functions and Route Handlers. */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component, where cookies are read-only.
          // The proxy refreshes the session cookies on every request instead.
        }
      },
    },
  });
}

/**
 * For a screen's first data load: a Supabase client for the signed-in
 * household, or a redirect to the login page. Call inside a <Suspense> boundary.
 */
export async function requireHousehold() {
  // What follows reads the clock (the session expiry check in getClaims, and
  // usually today's date), so it must run at request time, not in a prerender.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/login");
  return supabase;
}

/** A friendly message for a failed first load, with a hint if the migration is missing. */
export function describeLoadError(e: unknown, table: string): string {
  const message = e && typeof e === "object" && "message" in e ? String(e.message) : "Unknown error";
  if (/does not exist|Could not find the/i.test(message)) {
    return `The database is missing something the ${table.replace("_", " ")} screen needs. Run the newest files in supabase/migrations (in number order) in the Supabase SQL editor.`;
  }
  return `Couldn't load ${table.replace("_", " ")}: ${message}`;
}
