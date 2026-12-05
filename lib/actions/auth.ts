"use server";

import { AuthError } from "next-auth";

import { signIn, signOut } from "@/auth";
import { DEFAULT_SIGNED_IN_PATH } from "@/auth.config";
import { hashPassword } from "@/lib/auth/password";
import { prisma } from "@/lib/db";
import { signInSchema, signUpSchema } from "@/lib/validations/auth";

export type AuthFormState = {
  /** Shown above the form. */
  message?: string;
  /** Keyed by field name, shown under the matching input. */
  fieldErrors?: Partial<Record<string, string>>;
};

/** Postgres unique-constraint violation, as surfaced by Prisma. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

/** First message per field, which is all the form displays. */
function toFieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const fieldErrors: Record<string, string> = {};

  for (const issue of issues) {
    const key = issue.path[0];

    if (typeof key === "string" && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }

  return fieldErrors;
}

/**
 * Create an account, then sign in.
 *
 * Validated server-side even though the same schema runs in the browser: the
 * client check is a convenience and anything can post to a server action.
 */
export async function signUpAction(input: unknown): Promise<AuthFormState | undefined> {
  const parsed = signUpSchema.safeParse(input);

  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error.issues) };
  }

  const { name, email, password } = parsed.data;

  try {
    await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
      },
    });
  } catch (error) {
    // Checking first and inserting second would still race; the unique index
    // is the real guard, so the violation is what gets handled.
    if (isUniqueViolation(error)) {
      return { fieldErrors: { email: "An account with this email already exists" } };
    }

    console.error("[auth] sign-up failed", error);
    return { message: "Could not create your account. Please try again." };
  }

  // Throws a redirect on success, which must not be swallowed.
  await signIn("credentials", { email, password, redirectTo: DEFAULT_SIGNED_IN_PATH });
}

export async function signInAction(input: unknown): Promise<AuthFormState | undefined> {
  const parsed = signInSchema.safeParse(input);

  if (!parsed.success) {
    return { fieldErrors: toFieldErrors(parsed.error.issues) };
  }

  const { email, password } = parsed.data;

  try {
    await signIn("credentials", { email, password, redirectTo: DEFAULT_SIGNED_IN_PATH });
  } catch (error) {
    // One message for every failure mode, so the form cannot be used to work
    // out which emails have accounts.
    if (error instanceof AuthError) {
      return { message: "Invalid email or password." };
    }

    // `signIn` signals success by throwing NEXT_REDIRECT. Rethrow it.
    throw error;
  }
}

export async function signInWithGoogleAction(): Promise<void> {
  await signIn("google", { redirectTo: DEFAULT_SIGNED_IN_PATH });
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
