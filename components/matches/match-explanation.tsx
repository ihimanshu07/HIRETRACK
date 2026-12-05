import { CATEGORY_LABELS } from "@/lib/skills";
import type { MatchBreakdown } from "@/lib/matching/types";

/**
 * The arithmetic, written out.
 *
 * This is the answer to "show how the score was calculated, so it's
 * explainable, not a black box". The test suite asserts that the published
 * formula reproduces the published number; this component is where a user
 * gets to check the same thing by eye.
 *
 * It is deliberately a table of numbers rather than a chart. A chart would
 * show the shape of the result; the question here is "why is it 78", and
 * the only honest answer to that is the sum.
 */

/**
 * One decimal place, deliberately.
 *
 * A whole-number percentage makes the sum look wrong: 0.6636 prints as
 * "66%", and the reader checking "66 × 0.7" gets 46.2 against a printed
 * 46.5. The extra digit is not precision for its own sake — it is what
 * makes the line verifiable by the person reading it, which is the only
 * reason this panel exists.
 */
function percent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function decimal(value: number): string {
  return value.toFixed(2);
}

/** One line of the sum: a half of the score, its weight, and its product. */
function Term({
  name,
  detail,
  value,
  weight,
}: {
  name: string;
  detail: string;
  value: number;
  weight: number;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-t border-border py-2.5">
      <div className="min-w-0">
        <p className="text-sm">{name}</p>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
      <p className="shrink-0 text-sm whitespace-nowrap tabular-nums">
        <span className="text-muted-foreground">
          {percent(value)} × {weight}
        </span>
        <span className="ml-2">= {(value * weight * 100).toFixed(1)}</span>
      </p>
    </div>
  );
}

export function MatchExplanation({
  breakdown,
  score,
}: {
  breakdown: MatchBreakdown;
  score: number;
}) {
  const { skill, similarity, weights, skills, unusedSkills, skillsUnavailable } = breakdown;
  const skillValue = skill.score ?? 0;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex flex-col">
          {skillsUnavailable ? (
            <p className="border-t border-border py-2.5 text-sm text-muted-foreground">
              This job description does not name a single tool or technology the
              matcher recognises, so there is no skill overlap to measure. The
              whole score is the wording comparison below.
            </p>
          ) : (
            <Term
              name="Skill overlap"
              detail={`${decimal(skill.earned)} of ${decimal(skill.available)} demand weight — ${skill.matchedCount} of ${skills.length} skills`}
              value={skillValue}
              weight={weights.skill}
            />
          )}

          <Term
            name="Wording similarity"
            detail={`${similarity.sharedTermCount} terms in common, out of ${similarity.jobTermCount} in the job and ${similarity.resumeTermCount} in your resume`}
            value={similarity.score}
            weight={weights.similarity}
          />

          {/*
            Both the running total and the rounded score, because they are
            not the same number and hiding that invites the reader to think
            the two lines above do not add up.
          */}
          <div className="flex items-baseline justify-between gap-4 border-t border-border py-2.5">
            <p className="text-sm text-muted-foreground">Total</p>
            <p className="text-sm tabular-nums text-muted-foreground">
              {(
                (skillsUnavailable ? 0 : skillValue * weights.skill) * 100 +
                similarity.score * weights.similarity * 100
              ).toFixed(1)}
            </p>
          </div>

          <div className="flex items-baseline justify-between gap-4 border-t-2 border-foreground/15 pt-2.5">
            <p className="text-sm font-medium">Score, rounded</p>
            <p className="text-sm font-medium tabular-nums">{score}</p>
          </div>
        </div>

        <p className="mt-3 max-w-prose text-xs text-muted-foreground">
          100 is not reachable in practice. Covering every skill a job names
          earns 70; the wording half contributes about 8 of its 30 even for a
          resume written for the job, because two documents are never worded
          the same way. A score in the 70s is an excellent match.
        </p>
      </div>

      {skills.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-xs text-muted-foreground">
            How each skill was weighted
          </h4>

          {/* Horizontally scrollable rather than squeezed: five numeric
              columns do not fit a phone, and a cramped table is unreadable
              in a way a scrolled one is not. */}
          <div className="-mx-1 overflow-x-auto px-1">
            <table className="w-full min-w-[34rem] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th scope="col" className="py-1.5 pr-3 font-normal">
                    Skill
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-normal">
                    In the job
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-normal">
                    In your resume
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-normal">
                    Asked as
                  </th>
                  <th scope="col" className="py-1.5 text-right font-normal">
                    Weight
                  </th>
                </tr>
              </thead>
              <tbody>
                {skills.map((finding) => (
                  <tr key={finding.id} className="border-t border-border">
                    <td className="py-1.5 pr-3">
                      <span className={finding.matched ? "" : "text-muted-foreground"}>
                        {finding.label}
                      </span>
                      <span className="ml-2 text-xs text-faint">
                        {CATEGORY_LABELS[finding.category]}
                      </span>
                    </td>
                    <td className="py-1.5 pr-3 tabular-nums">{finding.jobMentions}×</td>
                    <td className="py-1.5 pr-3 tabular-nums">
                      {finding.resumeMentions === 0 ? (
                        <span className="text-muted-foreground">not found</span>
                      ) : (
                        `${finding.resumeMentions}×`
                      )}
                    </td>
                    <td className="py-1.5 pr-3 text-muted-foreground">
                      {finding.emphasis === "neutral" ? "mentioned" : finding.emphasis}
                    </td>
                    <td className="py-1.5 text-right tabular-nums">
                      {decimal(finding.weight)}
                      <span className="ml-1.5 text-xs text-faint">
                        {decimal(finding.factors.intrinsic)}×
                        {decimal(finding.factors.repetition)}×
                        {decimal(finding.factors.emphasis)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs text-muted-foreground">
            Weight is the skill&rsquo;s own informativeness, times how often this
            job repeats it, times whether the job calls it required or optional.
          </p>
        </div>
      ) : null}

      {similarity.sharedTerms.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-xs text-muted-foreground">
            The words doing the most work in the similarity half
          </h4>
          <ul className="flex flex-wrap gap-1.5">
            {similarity.sharedTerms.map((term) => (
              <li
                key={term.term}
                className="rounded border border-border bg-raised px-2 py-0.5 font-mono text-xs"
              >
                {term.term}
                <span className="ml-1.5 text-faint">
                  {term.jobCount}/{term.resumeCount}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Counts are mentions in the job and in your resume. Common English
            and job-advert boilerplate — &ldquo;experience&rdquo;,
            &ldquo;team&rdquo;, &ldquo;candidate&rdquo; — is excluded, because
            every pair of documents shares it.
          </p>
        </div>
      ) : null}

      {unusedSkills.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h4 className="text-xs text-muted-foreground">
            On your resume, not asked for here
          </h4>
          <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
            {unusedSkills.map((item) => item.label).join(" · ")}
          </p>
          <p className="text-xs text-muted-foreground">
            Not a problem — it costs you nothing. It is here so you can see what
            this job is ignoring about you.
          </p>
        </div>
      ) : null}
    </div>
  );
}
