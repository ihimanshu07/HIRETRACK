import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/app/page-header";
import { Empty, Section } from "@/components/app/section";
import { DurationChart } from "@/components/analytics/duration-chart";
import { FunnelChart } from "@/components/analytics/funnel-chart";
import { MatchStatsSection } from "@/components/analytics/match-stats";
import { SourceTable } from "@/components/analytics/source-table";
import { StatTile } from "@/components/analytics/stat-tile";
import { WeeklyChart } from "@/components/analytics/weekly-chart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import {
  getFunnel,
  getHeadline,
  getMatchStats,
  getSourcePerformance,
  getStageDurations,
  getWeeklyVolume,
} from "@/lib/data/analytics";
import { getUserPreferences } from "@/lib/data/users";

export const metadata: Metadata = {
  title: "Analytics",
  description:
    "Response rate, where applications drop out, which sources answer, and how long each stage takes.",
};

function percent(value: number | null): string {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

/**
 * The numbers the page leads with.
 *
 * Six tiles rather than six charts: each of these is one current value,
 * and a single value is a stat tile — a one-bar bar chart says the same
 * thing with more ink and less clarity.
 */
async function Headline() {
  const user = await requireUser();
  const headline = await getHeadline(user.id);

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      <StatTile
        label="Applications sent"
        value={headline.applied}
        hint={
          headline.total > headline.applied
            ? `${headline.total - headline.applied} more still on the wishlist`
            : "All time"
        }
      />
      <StatTile
        label="Heard back"
        value={percent(headline.responseRate)}
        hint={`${headline.responded} of ${headline.applied} got any answer`}
      />
      <StatTile
        label="Reached an interview"
        value={percent(headline.interviewRate)}
        hint={`${headline.interviewed} of ${headline.applied}`}
      />
      <StatTile
        label="Offers"
        value={headline.offers}
        hint={headline.offers === 0 ? "Not yet" : "On the table or taken"}
      />
      <StatTile
        label="Typical wait for a reply"
        value={
          headline.medianDaysToReply === null
            ? "—"
            : `${Math.round(headline.medianDaysToReply)}d`
        }
        hint="Median, from applying to any answer"
      />
      <StatTile
        label="Still silent"
        value={headline.stillWaiting}
        hint="Applied, never heard anything"
      />
    </div>
  );
}

async function Funnel() {
  const user = await requireUser();
  const steps = await getFunnel(user.id);

  return (
    <Section
      id="funnel"
      title="Where applications drop out"
      description="Counted from your history, so an application that was rejected after an onsite still counts as having reached interview."
    >
      <FunnelChart steps={steps} />
    </Section>
  );
}

async function Weekly() {
  const user = await requireUser();
  const preferences = await getUserPreferences(user.id);
  const volume = await getWeeklyVolume(user.id, preferences.timezone);

  return (
    <Section
      id="weekly"
      title="Applications per week"
      description={
        volume.olderThanWindow > 0
          ? `The last ${volume.weeks} weeks. ${volume.olderThanWindow} older ${
              volume.olderThanWindow === 1 ? "application is" : "applications are"
            } not shown here but still counted above.`
          : `The last ${volume.weeks} weeks.`
      }
    >
      <WeeklyChart points={volume.points} />
    </Section>
  );
}

async function Sources() {
  const user = await requireUser();
  const rows = await getSourcePerformance(user.id);

  return (
    <Section
      id="sources"
      title="Which sources answer"
      description="A high rate from two applications is not a finding. The counts are there so you can tell which rows mean something."
    >
      <SourceTable rows={rows} />
    </Section>
  );
}

async function Durations() {
  const user = await requireUser();
  const rows = await getStageDurations(user.id);

  return (
    <Section
      id="durations"
      title="How long each stage takes"
      description="The median of completed moves. A stage something is sitting in right now has no duration yet, so it is not counted."
    >
      <DurationChart rows={rows} />
    </Section>
  );
}

/** Shown instead of everything when there is nothing to measure. */
async function Gate({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const headline = await getHeadline(user.id);

  if (headline.total === 0) {
    return (
      <Section id="empty" title="Nothing to measure yet">
        <Empty
          action={
            <Button asChild size="sm">
              <Link href="/applications/new">Add your first application</Link>
            </Button>
          }
        >
          These numbers are built from your own history — when you applied, what
          moved, and when. Add a few applications and move them along the board,
          and this page starts answering where your search is actually losing
          people.
        </Empty>
      </Section>
    );
  }

  return <>{children}</>;
}

async function Matches() {
  const user = await requireUser();
  const stats = await getMatchStats(user.id);

  return <MatchStatsSection stats={stats} />;
}

export default function AnalyticsPage() {
  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        title="How it is going"
        description="Not how many you have sent — where they stop, who answers, and how long it takes."
      />

      <Suspense fallback={<Skeleton className="h-72 w-full" />}>
        <Gate>
          <div className="flex flex-col gap-7">
            <Suspense fallback={<Skeleton className="h-52 w-full" />}>
              <Headline />
            </Suspense>

            <div className="grid gap-5 lg:grid-cols-2">
              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <Funnel />
              </Suspense>

              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <Weekly />
              </Suspense>

              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <Sources />
              </Suspense>

              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <Durations />
              </Suspense>

              <Suspense fallback={<Skeleton className="h-64 w-full" />}>
                <Matches />
              </Suspense>
            </div>

            <p className="max-w-prose text-xs text-muted-foreground">
              A job search produces small numbers, and small numbers are noisy.
              A conversion rate built on four interviews can swing twenty points
              on one outcome. Read these as a direction, not a measurement, and
              pay most attention to the rows with the largest counts beside them.
            </p>
          </div>
        </Gate>
      </Suspense>
    </div>
  );
}
