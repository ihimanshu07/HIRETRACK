"use client";

import { useFormStatus } from "react-dom";

import { GoogleMark } from "@/components/auth/google-mark";
import { Button } from "@/components/ui/button";
import { signInWithGoogleAction } from "@/lib/actions/auth";

/**
 * Plain form posting to a server action, so the OAuth redirect is driven by
 * the server and works even before hydration.
 */
function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="outline" className="w-full" disabled={pending}>
      <GoogleMark />
      {pending ? "Redirecting to Google…" : "Continue with Google"}
    </Button>
  );
}

export function GoogleSignInButton() {
  return (
    <form action={signInWithGoogleAction} className="w-full">
      <SubmitButton />
    </form>
  );
}
