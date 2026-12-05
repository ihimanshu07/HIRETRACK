import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import { DigestSettingsForm } from "@/components/settings/digest-settings-form";
import { GoogleConnection } from "@/components/settings/google-connection";
import { ShareLinks } from "@/components/settings/share-links";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { getSignInMethods } from "@/lib/data/accounts";
import { listShareLinks } from "@/lib/data/share";
import { getUserPreferences } from "@/lib/data/users";
import { isGoogleAuthConfigured, isMailConfigured } from "@/lib/env";
import { supportedTimeZones } from "@/lib/time";

export const metadata: Metadata = {
  title: "Settings",
};

/**
 * Sign-in methods.
 *
 * Only rendered when the deployment has Google credentials: offering to
 * connect a provider that cannot work would be a button that always fails.
 */
async function SignInMethods() {
  const user = await requireUser();
  const methods = await getSignInMethods(user.id);

  return (
    <Section
      id="sign-in"
      title="Sign-in methods"
      description="How you get into this account. You can keep both."
    >
      <GoogleConnection
        connected={Boolean(methods.google)}
        isOnlyMethod={methods.googleIsOnlyMethod}
      />
    </Section>
  );
}

async function SettingsData() {
  const user = await requireUser();
  const preferences = await getUserPreferences(user.id);

  return (
    <Section
      id="digest"
      title="Daily digest"
      description={
        <>
          Sent to {preferences.email || "your account email"}.
          {isMailConfigured
            ? null
            : " Mail is not configured on this deployment, so the digest is written to the server log instead of being sent."}
        </>
      }
    >
      <DigestSettingsForm
        timeZones={supportedTimeZones()}
        initialTimezone={preferences.timezone}
        initialDigestOptIn={preferences.digestOptIn}
      />
    </Section>
  );
}

/**
 * Share links.
 *
 * Its own Suspense boundary, below the rest: it is the only section whose
 * data is about people outside this account, and it is the one worth
 * reading slowly, so it does not share a loading state with the time-zone
 * form above it.
 */
async function Sharing() {
  const user = await requireUser();
  const links = await listShareLinks(user.id);

  return (
    <Section
      id="sharing"
      title="Share your board"
      description="Read-only links you can hand out and close again."
    >
      <ShareLinks links={links} />
    </Section>
  );
}

export default function SettingsPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <PageHeader
        title="Settings"
        description="Your time zone decides what “today” means, everywhere in the app and in the email."
      />

      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <SettingsData />
      </Suspense>

      {isGoogleAuthConfigured ? (
        <Suspense fallback={<Skeleton className="h-32 w-full" />}>
          <SignInMethods />
        </Suspense>
      ) : null}

      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Sharing />
      </Suspense>
    </div>
  );
}
