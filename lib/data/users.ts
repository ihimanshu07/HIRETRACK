import { cache } from "react";

import { prisma } from "@/lib/db";

/**
 * Settings that live in the database rather than the session.
 *
 * Deliberately not stored in the JWT: a token is only refreshed on sign-in, so
 * a timezone kept there would stay stale until the user signed out and back
 * in. Read per request instead, wrapped in React's `cache` so a page and its
 * layout share one query.
 */
export const getUserPreferences = cache(async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { timezone: true, digestOptIn: true, email: true, name: true },
  });

  // A signed-in user whose row has gone (deleted mid-session) still gets
  // usable defaults rather than a crash.
  return user ?? { timezone: "UTC", digestOptIn: false, email: "", name: null };
});

export type UserPreferences = Awaited<ReturnType<typeof getUserPreferences>>;
