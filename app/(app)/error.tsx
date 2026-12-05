"use client";

import { RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

import { Button } from "@/components/ui/button";

/**
 * Something threw while rendering a signed-in page.
 *
 * Inside the app layout, so the person keeps their navigation and can get
 * out without the back button. Three rules for this page:
 *
 *   - It never shows `error.message`. A server error message can carry a
 *     query, a column name or a connection string, and this component runs
 *     in the browser where that would be readable by anyone looking.
 *   - It offers the thing that actually works. Most of these are a dropped
 *     database connection or a deploy mid-navigation, and both are fixed by
 *     trying again, so `reset()` is the primary action.
 *   - It gives the digest. That is the one string that ties what the person
 *     saw to a line in the server log, and quoting it is the difference
 *     between a useful report and "it broke".
 */
export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Name and digest only: the message may hold data the log should not.
    console.error("render failed", { name: error.name, digest: error.digest });
  }, [error]);

  return (
    <div className="flex max-w-prose flex-col items-start gap-4 rounded-lg border border-dashed px-6 py-12">
      <h1 className="text-xl font-semibold tracking-tight">This page did not load</h1>

      <p className="prose-reading text-sm text-muted-foreground">
        Something failed on the server while putting this page together. Your
        data is untouched — nothing was being written. Trying again usually
        works; if it does not, the database may be briefly unreachable.
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={reset}>
          <RotateCw className="size-4" aria-hidden />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Go to the dashboard</Link>
        </Button>
      </div>

      {error.digest ? (
        <p className="text-xs text-faint">
          Reference <span className="font-mono">{error.digest}</span> — quote this
          if you report it; it matches a line in the server log.
        </p>
      ) : null}
    </div>
  );
}
