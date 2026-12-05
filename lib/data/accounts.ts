import "server-only";

import { cache } from "react";

import { prisma } from "@/lib/db";

export type SignInMethods = {
  /** Whether a password is set, i.e. whether email sign-in works. */
  hasPassword: boolean;
  /** The linked Google account, if there is one. */
  google: { id: string } | null;
  /**
   * Whether unlinking Google would leave the account with no way back in.
   * The UI must refuse the unlink in that case, and so must the action.
   */
  googleIsOnlyMethod: boolean;
};

/**
 * How this user can sign in.
 *
 * Scoped by `userId` throughout: there is no path here that reads an account
 * row without it. Wrapped in React's `cache` so the settings page can ask
 * more than once in a render without a second query.
 */
export const getSignInMethods = cache(async (userId: string): Promise<SignInMethods> => {
  const [user, google] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    }),
    prisma.account.findFirst({
      where: { userId, provider: "google" },
      select: { id: true },
    }),
  ]);

  const hasPassword = Boolean(user?.passwordHash);

  return {
    hasPassword,
    google,
    googleIsOnlyMethod: Boolean(google) && !hasPassword,
  };
});
