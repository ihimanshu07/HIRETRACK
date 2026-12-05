"use client";

import { Check } from "lucide-react";
import { useTransition } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";

import { GoogleMark } from "@/components/auth/google-mark";
import { Button } from "@/components/ui/button";
import { connectGoogleAction, disconnectGoogleAction } from "@/lib/actions/accounts";

function ConnectButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="outline" size="sm" disabled={pending}>
      <GoogleMark />
      {pending ? "Redirecting to Google…" : "Connect Google"}
    </Button>
  );
}

/**
 * Whether this account can also sign in with Google.
 *
 * Connecting is a plain form posting to a server action, so the OAuth
 * redirect is driven by the server and works before hydration. Disconnecting
 * is a transition because it stays on the page.
 */
export function GoogleConnection({
  connected,
  isOnlyMethod,
}: {
  connected: boolean;
  /** True when Google is the only way into this account. */
  isOnlyMethod: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  const disconnect = () => {
    startTransition(async () => {
      const result = await disconnectGoogleAction();

      if (result.ok) {
        toast.success("Google disconnected");
      } else {
        toast.error(result.message);
      }
    });
  };

  if (!connected) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground">
          Not connected. Connect it and you can sign in either way.
        </p>

        <form action={connectGoogleAction}>
          <ConnectButton />
        </form>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <p className="flex items-center gap-2 text-sm">
        <Check className="size-4 text-primary" aria-hidden />
        Connected. You can sign in with Google.
      </p>

      {isOnlyMethod ? (
        // Stated rather than hidden: a disabled button with no reason beside
        // it is a dead end. The server refuses this case regardless.
        <p className="text-sm text-muted-foreground">
          Set a password before disconnecting, or you will be locked out.
        </p>
      ) : (
        <Button variant="outline" size="sm" onClick={disconnect} disabled={isPending}>
          {isPending ? "Disconnecting…" : "Disconnect"}
        </Button>
      )}
    </div>
  );
}
