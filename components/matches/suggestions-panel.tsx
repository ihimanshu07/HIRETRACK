"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { enhanceSuggestionsAction } from "@/lib/actions/matches";

/**
 * The advice, and the optional model pass over it.
 *
 * The list itself is the same either way. What changes is the line above it,
 * which says where the words came from — and that line is not decoration.
 * Rule-based advice is a restatement of numbers shown further down the page;
 * model-written advice is not, and a reader deciding how much to trust a
 * sentence needs to know which they are reading.
 *
 * Switching back to the rules is a local toggle, not a request: both lists
 * are rendered on the server and handed down, so the comparison costs
 * nothing and cannot fail.
 */
export function SuggestionsPanel({
  matchId,
  suggestions,
  ruleSuggestions,
  source,
  llmEnabled,
}: {
  matchId: string;
  /** What is stored on the row — rule-based or model-written. */
  suggestions: string[];
  /** Always recomputed from the breakdown, so it is available to fall back to. */
  ruleSuggestions: string[];
  source: "RULES" | "LLM";
  llmEnabled: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showingRules, setShowingRules] = useState(false);

  const isModelWritten = source === "LLM";
  const shown = isModelWritten && !showingRules ? suggestions : ruleSuggestions;

  const rewrite = () => {
    setError(null);

    startTransition(async () => {
      const result = await enhanceSuggestionsAction(matchId);

      if (!result.ok) {
        setError(result.message ?? "The suggestions could not be rewritten.");
      }

      /*
       * No success branch. The action calls `refresh()`, so this component
       * re-renders from the server with the new list and the new source —
       * holding a copy in local state as well would give two places for the
       * same fact to live.
       */
    });
  };

  if (shown.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="text-xs text-muted-foreground">What would help most</h3>

        {isModelWritten ? (
          <button
            type="button"
            onClick={() => setShowingRules(!showingRules)}
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            {showingRules ? "Show the rewritten advice" : "Show the rule-based advice"}
          </button>
        ) : null}
      </div>

      <ol className="flex flex-col gap-2">
        {shown.map((suggestion, index) => (
          <li key={suggestion} className="flex gap-3 text-sm">
            <span className="w-4 shrink-0 text-right tabular-nums text-faint">
              {index + 1}
            </span>
            <span className="max-w-prose">{suggestion}</span>
          </li>
        ))}
      </ol>

      <p className="max-w-prose text-xs text-muted-foreground">
        {isModelWritten && !showingRules
          ? "Written by Claude from the findings below, after reading your resume. The score itself is unchanged — no model takes part in working it out."
          : "Every sentence here restates a number you can check further down this page. No model was involved."}
      </p>

      {/*
        The button only exists where the deployment has configured a key, and
        only on advice that has not already been rewritten. A button that
        cannot work is worse than no button.
      */}
      {llmEnabled && !isModelWritten ? (
        <div className="mt-1 flex flex-col gap-2">
          <div>
            <Button variant="outline" size="sm" onClick={rewrite} disabled={isPending}>
              {isPending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Rewriting…
                </>
              ) : (
                <>
                  <Sparkles className="size-4" aria-hidden />
                  Rewrite with Claude
                </>
              )}
            </Button>
          </div>

          <p className="max-w-prose text-xs text-faint">
            Sends this job description and this resume&rsquo;s text to the
            Anthropic API, which rewrites the advice against the actual lines
            on your resume. The score does not change.
          </p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="max-w-prose text-xs text-destructive">
          {error}
        </p>
      ) : null}

      {/* Announced for a screen reader, which has no spinner to look at. */}
      <span aria-live="polite" className="sr-only">
        {isPending ? "Rewriting the suggestions." : ""}
      </span>
    </div>
  );
}
