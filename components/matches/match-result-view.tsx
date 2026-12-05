import { MatchExplanation } from "@/components/matches/match-explanation";
import { ScoreRing } from "@/components/matches/score-ring";
import { SkillChips } from "@/components/matches/skill-chips";
import { SuggestionsPanel } from "@/components/matches/suggestions-panel";
import type { MatchRecord } from "@/lib/data/matches";
import { parseBreakdown } from "@/lib/data/matches";
import { isLlmSuggestionsConfigured } from "@/lib/env";
import { scoreBand } from "@/lib/matching/bands";
import { buildSuggestions } from "@/lib/matching/suggestions";
import { formatDate } from "@/lib/format";

/**
 * A stored match, displayed.
 *
 * A Server Component on purpose. It reads `CATEGORY_LABELS`, and the module
 * that exports it also builds the 305-entry skill index at import time —
 * none of which has any business in a browser bundle. Keeping this on the
 * server means the client only ever receives the rendered markup.
 */
export function MatchResultView({ match }: { match: MatchRecord }) {
  const band = scoreBand(match.score);
  const breakdown = parseBreakdown(match.breakdown);

  const matched = breakdown?.skills.filter((skill) => skill.matched) ?? [];
  const missing = breakdown?.skills.filter((skill) => !skill.matched) ?? [];

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <ScoreRing score={match.score} />

        <div className="min-w-0 flex-1">
          <p className="max-w-prose text-sm">{band.summary}</p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {match.resumeName}
            {match.resumeVersionId === null ? " (since deleted)" : ""} ·{" "}
            {formatDate(match.createdAt)}
          </p>
        </div>
      </div>

      {/*
        The rule-based list is recomputed here rather than stored twice. It
        is a pure function of the breakdown, so it is always available even
        on a row whose stored advice a model has since rewritten — which is
        what makes "show the rule-based advice" free.
      */}
      <SuggestionsPanel
        matchId={match.id}
        suggestions={match.suggestions}
        ruleSuggestions={breakdown ? buildSuggestions(breakdown) : match.suggestions}
        source={match.suggestionsSource}
        llmEnabled={isLlmSuggestionsConfigured && breakdown !== null}
      />

      {breakdown ? (
        <>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <h3 className="text-xs text-muted-foreground">
                You have {matched.length === 0 ? "none of these" : `${matched.length} of these`}
              </h3>
              <SkillChips
                findings={matched}
                emptyMessage="Nothing this job names appears in your resume."
              />
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-xs text-muted-foreground">
                Missing {missing.length > 0 ? `(${missing.length})` : ""}
              </h3>
              <SkillChips
                findings={missing}
                emptyMessage="Nothing missing. Your resume names everything this job asks for."
              />
            </div>
          </div>

          {/*
            Collapsed by default, open on demand. The working has to be
            available to be believed, but most readings end at the score and
            the suggestions — putting the table in front of that would bury
            the answer under its own proof.
          */}
          <details className="group rounded-lg border border-border bg-raised px-4 py-3">
            <summary className="cursor-pointer text-sm select-none marker:text-faint">
              How this score was calculated
            </summary>
            <div className="pt-4">
              <MatchExplanation breakdown={breakdown} score={match.score} />
            </div>
          </details>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          This result was saved by an older version of the matcher, so the
          working is not available for it. Run it again to see the full
          breakdown.
        </p>
      )}
    </div>
  );
}
