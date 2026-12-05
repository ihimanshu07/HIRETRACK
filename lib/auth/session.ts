import { redirect } from "next/navigation";
import { cache } from "react";

import { auth } from "@/auth";

/**
 * The signed-in user, or null.
 *
 * Wrapped in React's `cache` so a layout and the page inside it share one
 * session read per request instead of decoding the cookie twice.
 */
export const getSessionUser = cache(async () => {
  const session = await auth();

  return session?.user?.id ? session.user : null;
});

/**
 * The real authorization gate. The proxy only makes an optimistic redirect, so
 * every protected page, server action and route handler calls this and uses
 * the returned id to scope its queries.
 */
export async function requireUser() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}
