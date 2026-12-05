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
    /* Sized and shaped to match the password submit above it: the two are
       alternatives, so neither should look like the lesser option. The
       border is the strong step, because at bg-background on a white card
       the default hairline all but disappears. */
    <Button
      type="submit"
      variant="outline"
      className="h-10 w-full rounded-full border-strong"
      disabled={pending}
    >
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
