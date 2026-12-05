import { AuthDivider } from "@/components/auth/auth-divider";
import { GoogleMark } from "@/components/auth/google-mark";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { isGoogleAuthConfigured, showGoogleSetupHint } from "@/lib/env";

/**
 * The Google half of the sign-in page.
 *
 * One component for both /login and /signup so the two never drift, and so
 * the three states live in one place: offered, explained (development, no
 * credentials), or absent (production, no credentials).
 */
export function GoogleAuthSection() {
  if (isGoogleAuthConfigured) {
    return (
      <div className="flex flex-col gap-5">
        <AuthDivider />
        <GoogleSignInButton />
      </div>
    );
  }

  if (!showGoogleSetupHint) {
    return null;
  }

  return (
    <div className="flex flex-col gap-5">
      <AuthDivider />

      <div className="flex flex-col gap-2">
        <div
          aria-hidden
          className="flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-strong bg-raised px-4 py-2 text-sm text-faint"
        >
          <span className="opacity-40">
            <GoogleMark />
          </span>
          Continue with Google
        </div>

        <p className="text-xs text-faint">
          Shown in development only. Set <code className="font-mono">AUTH_GOOGLE_ID</code> and{" "}
          <code className="font-mono">AUTH_GOOGLE_SECRET</code> in <code className="font-mono">.env</code>{" "}
          to turn this on — see <code className="font-mono">.env.example</code> for the steps.
        </p>
      </div>
    </div>
  );
}
