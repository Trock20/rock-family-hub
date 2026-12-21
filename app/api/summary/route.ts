import { createHash, timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { buildSummary } from "@/lib/summary";

/**
 * GET /api/summary — today at a glance for the Scriptable widget.
 *
 * Read-only. Send the widget key as `Authorization: Bearer <SUMMARY_API_KEY>`.
 * The proxy doesn't run here (no login redirect); this key check is the lock.
 */

const noStore = { "Cache-Control": "no-store" };

/** Compare without leaking how much of the key matched. */
function sameKey(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function GET(request: Request) {
  await connection(); // Always at request time: never prerendered or cached.

  const expected = process.env.SUMMARY_API_KEY;
  if (!expected || expected.length < 24 || !process.env.SUPABASE_SECRET_KEY) {
    return Response.json({ error: "not_configured" }, { status: 503, headers: noStore });
  }

  const header = request.headers.get("authorization") ?? "";
  const given = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  if (!given || !sameKey(given, expected)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: noStore });
  }

  const summary = await buildSummary(createAdminClient(), new Date());
  return Response.json(summary, { headers: noStore });
}
