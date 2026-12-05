"use client";

import { RefreshCw, X } from "lucide-react";
import { useState, type ReactNode } from "react";

import { MatchForm } from "@/components/matches/match-form";
import { Button } from "@/components/ui/button";

/**
 * Swaps between a stored result and the form that replaces it.
 *
 * A thin client shell on purpose: the result it shows is a Server Component
 * passed in as `children`, already rendered. That keeps the skills taxonomy
 * and the breakdown table on the server, and leaves this file responsible
 * for one piece of state — which of the two the user is looking at.
 */
export function MatchPanel({
  applicationId,
  resumes,
  defaultResumeId,
  initialJobDescription,
  hasResult,
  children,
}: {
  applicationId: string;
  resumes: { id: string; name: string }[];
  defaultResumeId: string;
  initialJobDescription: string;
  hasResult: boolean;
  children: ReactNode;
}) {
  // Seeded from whether there is anything to show instead of the form.
  const [dismissed, setDismissed] = useState(hasResult);

  /*
   * Derived rather than stored. With no result there is nothing to show but
   * the form, so the form is not something the user can close — and deriving
   * that keeps the two from ever disagreeing, which a second piece of state
   * seeded from a prop eventually would.
   */
  const showForm = !hasResult || !dismissed;
  const setShowForm = (next: boolean) => setDismissed(!next);

  if (showForm) {
    return (
      <div className="flex flex-col gap-4">
        <MatchForm
          applicationId={applicationId}
          resumes={resumes}
          defaultResumeId={defaultResumeId}
          initialJobDescription={initialJobDescription}
          onDone={() => setShowForm(false)}
        />

        {hasResult ? (
          <div>
            <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
              <X className="size-4" aria-hidden />
              Keep the previous result
            </Button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {children}

      <div>
        <Button variant="outline" size="sm" onClick={() => setShowForm(true)}>
          <RefreshCw className="size-4" aria-hidden />
          Check again
        </Button>
      </div>
    </div>
  );
}
