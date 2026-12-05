import type { Metadata } from "next";
import { Suspense } from "react";

import { GoogleAuthSection } from "@/components/auth/google-auth-section";
import { LoginForm } from "@/components/auth/login-form";
import { Alert, AlertDescription } from "@/components/ui/alert";

export const metadata: Metadata = {
  title: "Sign in",
};

/**
 * Auth.js redirects here with `?error=` when an OAuth attempt fails. The
 * messages stay deliberately vague about whether an account exists.
 */
const OAUTH_ERRORS: Record<string, string> = {
  OAuthAccountNotLinked:
    "That email is already registered with a password. Sign in with your password first, then link Google from settings.",
  OAuthSignin: "Could not start the Google sign-in. Please try again.",
  OAuthCallback: "Google sign-in did not complete. Please try again.",
  AccessDenied: "Access denied.",
  Configuration: "Sign-in is misconfigured. Please contact support.",
};

/**
 * Reading `searchParams` makes a segment dynamic, which would stop the whole
 * sign-in page being prerendered. Isolating it behind Suspense keeps the form
 * in the static shell and streams in only this banner.
 */
async function SignInErrorAlert({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const { error } = await searchParams;
  const errorKey = Array.isArray(error) ? error[0] : error;

  if (!errorKey) {
    return null;
  }

  return (
    <Alert variant="destructive">
      <AlertDescription>
        {OAUTH_ERRORS[errorKey] ?? "Something went wrong signing you in."}
      </AlertDescription>
    </Alert>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col gap-1.5">
        <h1 className="display text-[2rem]">Sign in</h1>
        <p className="text-sm text-muted-foreground">
          Pick up your search where you left off.
        </p>
      </div>

      <Suspense fallback={null}>
        <SignInErrorAlert searchParams={searchParams} />
      </Suspense>

      <LoginForm />

      <GoogleAuthSection />
    </div>
  );
}
