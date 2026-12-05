"use server";

import { refresh } from "next/cache";

import { signIn } from "@/auth";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { isGoogleAuthConfigured } from "@/lib/env";

export type ActionMessage = { ok: true } | { ok: false; message: string };

/**
 * Link a Google account to the account already signed in.
 *
 * Auth.js does the linking itself: when an OAuth callback arrives with a valid
 * session, `handleLoginOrRegister` loads that user and calls `linkAccount`
 * rather than creating a second one. This works under the JWT strategy — the
 * session token is decoded and the user looked up by `sub`.
 *
 * Throws a redirect on success, which must not be swallowed by a caller.
 */
export async function connectGoogleAction(): Promise<void> {
  // Proves there is a session before starting an OAuth round trip.
  await requireUser();

  await signIn("google", { redirectTo: "/settings" });
}

/**
 * Unlink Google.
 *
 * Refused when it would lock the user out. Someone who signed up with Google
 * and never set a password has exactly one way in, and removing it would
 * leave them with an account they cannot reach — so the check is enforced
 * here on the server, not only hidden in the UI.
 */
export async function disconnectGoogleAction(): Promise<ActionMessage> {
  const user = await requireUser();

  if (!isGoogleAuthConfigured) {
    return { ok: false, message: "Google sign-in is not configured on this deployment." };
  }

  const account = await prisma.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });

  if (!account?.passwordHash) {
    return {
      ok: false,
      message:
        "Google is the only way into this account. Set a password first, then you can disconnect it.",
    };
  }

  // deleteMany, scoped by userId: an id from the client is never trusted, and
  // a count of 0 is the answer for "not yours" and "not there" alike.
  const { count } = await prisma.account.deleteMany({
    where: { userId: user.id, provider: "google" },
  });

  if (count === 0) {
    return { ok: false, message: "No Google account is connected." };
  }

  refresh();

  return { ok: true };
}
