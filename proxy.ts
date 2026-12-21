import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except Next internals, the PWA manifest, icons and other static files.
    "/((?!_next/static|_next/image|manifest.webmanifest|icons/|apple-touch-icon|favicon|.*\\.(?:png|jpg|jpeg|svg|ico|webp|webmanifest|txt)$).*)",
  ],
};
