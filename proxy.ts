import NextAuth from "next-auth";

import { authConfig } from "@/auth.config";

/**
 * Route protection (Next.js 16 renamed `middleware.ts` to `proxy.ts`).
 *
 * This runs on every matched request including prefetches, so it only reads
 * the session cookie — no database work — exactly as the Next.js docs advise.
 * Treat it as an optimistic redirect for a good UX, never as the only gate:
 * `requireUser()` re-checks on the server for every protected page, action and
 * route handler.
 */
export default NextAuth(authConfig).auth;

export const config = {
  /**
   * Everything except Next's internals and static assets. Matching broadly
   * means a route added later is protected by default — the fail-closed
   * direction. `authorized()` in auth.config.ts holds the public allow-list.
   */
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
