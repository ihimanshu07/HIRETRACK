import Link from "next/link";

import { Empty, Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import type { MatchStats } from "@/lib/data/analytics";

/**
 * What the resume matcher has said, and whether it was right.
 *
 * The comparison is the point. An average score tells you how generous
 * the scorer is; the gap between scored-and-interviewed and
 * scored-and-not tells you whether the score predicts anything for *you*.
 *
 * Both counts are printed, and the page refuses to draw the comparison at
 * all below a handful of applications on each side. A fifteen-point gap
 * between two groups of two is noise, and presenting it as a finding
 * would be the most misleading thing on this page.
 */

const MIN_PER_GROUP = 3;

function round(value: number | null): string {
  return value === null ? "—" : String(Math.round(value));
}

export function MatchStatsSection({ stats }: { stats: MatchStats }) {
  if (stats.scored === 0) {
    return (
      <Section id="match" title="Resume match">
        <Empty
          action={
            <Button asChild size="sm">
              <Link href="/applications">Open an application</Link>
            </Button>
          }
        >
          You have not scored a resume against any of these jobs yet. Open an
          application, paste the job description, and the scores collect here.
        </Empty>
      </Section>
    );
  }

  const comparable =
    stats.interviewedCount >= MIN_PER_GROUP &&
    stats.notInterviewedCount >= MIN_PER_GROUP &&
    stats.averageWhereInterviewed !== null &&
    stats.averageWhereNot !== null;

  const gap = comparable
    ? (stats.averageWhereInterviewed as number) - (stats.averageWhereNot as number)
    : null;

  return (
    <Section
      id="match"
      title="Resume match"
      description={`Across the ${stats.scored} ${
        stats.scored === 1 ? "application" : "applications"
      } you have scored. Only the latest score for each one counts.`}
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-baseline gap-3">
          <span className="font-sans text-[2rem] leading-none font-semibold [font-variant-numeric:proportional-nums]">
            {round(stats.averageScore)}
          </span>
          <span className="text-sm text-muted-foreground">average score</span>
        </div>

        {comparable ? (
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <h3 className="text-xs text-muted-foreground">
              Does a higher score mean a better outcome?
            </h3>

            <dl className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <dt>Reached an interview</dt>
                <dd className="tabular-nums">
                  {round(stats.averageWhereInterviewed)}
                  <span className="ml-2 text-xs text-faint">
                    {stats.interviewedCount} scored
                  </span>
                </dd>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <dt>Did not</dt>
                <dd className="tabular-nums">
                  {round(stats.averageWhereNot)}
                  <span className="ml-2 text-xs text-faint">
                    {stats.notInterviewedCount} scored
                  </span>
                </dd>
              </div>
            </dl>

            <p className="max-w-prose text-xs text-muted-foreground">
              {gap !== null && Math.abs(gap) < 5
                ? "There is no real difference between the two, which means the score is not predicting your outcomes. Treat it as a checklist for tailoring a resume, not as a forecast."
                : gap !== null && gap > 0
                  ? `The applications that got an interview scored about ${Math.round(gap)} points higher. That is a signal worth acting on, though with these numbers it is a hint rather than a measurement.`
                  : `The applications that got an interview scored about ${Math.round(Math.abs(gap ?? 0))} points lower — the opposite of what you would expect. Either the sample is too small to mean anything, or what is getting you interviews is not on the page the matcher is reading.`}
            </p>
          </div>
        ) : (
          <p className="max-w-prose border-t border-border pt-4 text-xs text-muted-foreground">
            Once at least {MIN_PER_GROUP} scored applications have reached an
            interview and {MIN_PER_GROUP} have not, this compares the two
            averages — which is the only way to find out whether the score
            predicts anything for you. You have {stats.interviewedCount} and{" "}
            {stats.notInterviewedCount} so far.
          </p>
        )}
      </div>
    </Section>
  );
}
