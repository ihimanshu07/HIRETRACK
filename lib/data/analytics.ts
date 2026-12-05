import type { ApplicationSource, ApplicationStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";

/**
 * The analytics queries.
 *
 * These are raw SQL because they are the questions Prisma's query builder
 * cannot ask: "how many applications ever *reached* interview" is a
 * `DISTINCT` over a history table, and "how long did each one sit in each
 * stage" needs a window function. Expressing those as several round trips
 * and a reduce in JavaScript would be slower and much harder to read.
 *
 * Two rules hold in every query here:
 *
 *   1. `userId` is a bound parameter in the WHERE clause, never interpolated.
 *      Every one uses `$queryRaw` as a tagged template, so Prisma sends the
 *      value separately from the statement. `$queryRawUnsafe` appears nowhere
 *      in this file, which is the point.
 *
 *   2. The current `status` column is never the source of a historical
 *      answer. An application that was rejected after an onsite reads as
 *      REJECTED today, and a funnel built from that column would say it
 *      never interviewed. Everything below reads `StageHistory`.
 *
 * Counts come back from Postgres as `BIGINT`, which the driver hands over as
 * a JavaScript `bigint`. Each query converts at its boundary, so nothing
 * downstream has to know.
 */

/** The stages a funnel counts, in order. Wishlist is not an application. */
export const FUNNEL_STAGES = [
  "APPLIED",
  "ONLINE_ASSESSMENT",
  "INTERVIEW",
  "OFFER",
] as const satisfies readonly ApplicationStatus[];

export type FunnelStage = (typeof FUNNEL_STAGES)[number];

export type FunnelStep = {
  status: FunnelStage;
  /** Applications that reached this stage at any point. */
  reached: number;
  /** Share of those that reached the previous stage. Null for the first. */
  conversionFromPrevious: number | null;
};

/**
 * How many applications ever reached each stage.
 *
 * `DISTINCT "applicationId"` matters: an application moved back and forth
 * between Assessment and Interview has several rows per stage, and counting
 * rows would report more interviews than applications.
 */
export async function getFunnel(userId: string): Promise<FunnelStep[]> {
  const rows = await prisma.$queryRaw<{ status: FunnelStage; reached: bigint }[]>`
    SELECT h."toStatus" AS status, COUNT(DISTINCT h."applicationId") AS reached
    FROM "StageHistory" h
    JOIN "Application" a ON a.id = h."applicationId"
    WHERE a."userId" = ${userId}
      AND h."toStatus" = ANY (${[...FUNNEL_STAGES]}::"ApplicationStatus"[])
    GROUP BY h."toStatus"
  `;

  const byStatus = new Map(rows.map((row) => [row.status, Number(row.reached)]));

  return FUNNEL_STAGES.map((status, index) => {
    const reached = byStatus.get(status) ?? 0;
    const previous = index === 0 ? null : (byStatus.get(FUNNEL_STAGES[index - 1]) ?? 0);

    return {
      status,
      reached,
      conversionFromPrevious: previous === null || previous === 0 ? null : reached / previous,
    };
  });
}

export type WeeklyPoint = {
  /** ISO date of the Monday starting the week, in the user's zone. */
  weekStart: string;
  applied: number;
};

export type WeeklyVolume = {
  points: WeeklyPoint[];
  /**
   * Applications sent before the window starts.
   *
   * Returned so the chart can say so. Without it the bars total 24 while
   * the tile above says 25, and a reader who notices has no way to tell a
   * window from a bug — which costs more trust than the missing bar is
   * worth.
   */
  olderThanWindow: number;
  weeks: number;
};

/**
 * Applications sent per week, in the user's own time zone.
 *
 * The zone matters more than it looks: bucketing in UTC moves a Sunday
 * evening application in Auckland into the following week, which is the kind
 * of quiet wrongness that makes someone distrust the whole page. Postgres
 * does the conversion, so the boundaries are right by construction.
 *
 * `generate_series` fills the weeks with no applications. Without it a gap
 * closes up and a fortnight off looks like continuous activity.
 */
export async function getWeeklyVolume(
  userId: string,
  timeZone: string,
  weeks = 16,
): Promise<WeeklyVolume> {
  const rows = await prisma.$queryRaw<{ week_start: Date; applied: bigint }[]>`
    WITH bounds AS (
      SELECT date_trunc('week', (now() AT TIME ZONE ${timeZone})) AS last_week
    ),
    series AS (
      SELECT generate_series(
        (SELECT last_week FROM bounds) - make_interval(weeks => ${weeks - 1}),
        (SELECT last_week FROM bounds),
        '1 week'
      ) AS week_start
    ),
    applied AS (
      SELECT date_trunc('week', (a."appliedAt" AT TIME ZONE ${timeZone})) AS week_start,
             COUNT(*) AS applied
      FROM "Application" a
      WHERE a."userId" = ${userId}
        AND a."appliedAt" IS NOT NULL
      GROUP BY 1
    )
    SELECT s.week_start, COALESCE(x.applied, 0) AS applied
    FROM series s
    LEFT JOIN applied x ON x.week_start = s.week_start
    ORDER BY s.week_start
  `;

  const [older] = await prisma.$queryRaw<{ older: bigint }[]>`
    SELECT COUNT(*) AS older
    FROM "Application" a
    WHERE a."userId" = ${userId}
      AND a."appliedAt" IS NOT NULL
      AND date_trunc('week', (a."appliedAt" AT TIME ZONE ${timeZone}))
          < date_trunc('week', (now() AT TIME ZONE ${timeZone})) - make_interval(weeks => ${weeks - 1})
  `;

  return {
    points: rows.map((row) => ({
      // The value is already local wall-clock; take the date part only.
      weekStart: row.week_start.toISOString().slice(0, 10),
      applied: Number(row.applied),
    })),
    olderThanWindow: Number(older?.older ?? 0),
    weeks,
  };
}

export type SourcePerformance = {
  source: ApplicationSource;
  applied: number;
  /** Reached Online Assessment or beyond — any answer at all. */
  responded: number;
  /** Reached Interview or beyond. */
  interviewed: number;
  offers: number;
  responseRate: number | null;
};

/**
 * How each source actually performs.
 *
 * "Responded" is defined as reaching any stage past Applied, which is the
 * only definition the data can support honestly: a rejection email is a
 * response, and an application that went straight from Applied to Rejected
 * did hear back. Silence is the row that never left Applied.
 */
export async function getSourcePerformance(userId: string): Promise<SourcePerformance[]> {
  const rows = await prisma.$queryRaw<
    {
      source: ApplicationSource;
      applied: bigint;
      responded: bigint;
      interviewed: bigint;
      offers: bigint;
    }[]
  >`
    WITH applied AS (
      SELECT a.id, a.source
      FROM "Application" a
      WHERE a."userId" = ${userId}
        AND EXISTS (
          SELECT 1 FROM "StageHistory" h
          WHERE h."applicationId" = a.id AND h."toStatus" = 'APPLIED'
        )
    ),
    reached AS (
      SELECT h."applicationId",
             bool_or(h."toStatus" IN ('ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED')) AS responded,
             bool_or(h."toStatus" IN ('INTERVIEW', 'OFFER')) AS interviewed,
             bool_or(h."toStatus" = 'OFFER') AS offered
      FROM "StageHistory" h
      JOIN applied ap ON ap.id = h."applicationId"
      GROUP BY h."applicationId"
    )
    SELECT ap.source,
           COUNT(*) AS applied,
           COUNT(*) FILTER (WHERE r.responded) AS responded,
           COUNT(*) FILTER (WHERE r.interviewed) AS interviewed,
           COUNT(*) FILTER (WHERE r.offered) AS offers
    FROM applied ap
    LEFT JOIN reached r ON r."applicationId" = ap.id
    GROUP BY ap.source
    ORDER BY COUNT(*) DESC, ap.source
  `;

  return rows.map((row) => {
    const applied = Number(row.applied);
    const responded = Number(row.responded);

    return {
      source: row.source,
      applied,
      responded,
      interviewed: Number(row.interviewed),
      offers: Number(row.offers),
      responseRate: applied === 0 ? null : responded / applied,
    };
  });
}

export type StageDuration = {
  status: ApplicationStatus;
  /** Median days spent in this stage before moving on. */
  medianDays: number;
  /** How many completed spells the median is computed from. */
  samples: number;
};

/**
 * How long applications sit in each stage before moving on.
 *
 * The median, not the mean. One application that sat in Assessment for four
 * months drags a mean into uselessness, and in a job search that outlier is
 * not rare — it is the company that never replied and was closed out later.
 *
 * Only *completed* spells count. A card sitting in Interview right now has
 * no duration yet, and counting the time so far would report every active
 * stage as shorter than it will turn out to be.
 */
export async function getStageDurations(userId: string): Promise<StageDuration[]> {
  const rows = await prisma.$queryRaw<
    { status: ApplicationStatus; median_days: number; samples: bigint }[]
  >`
    WITH spells AS (
      SELECT h."toStatus" AS status,
             EXTRACT(EPOCH FROM (
               LEAD(h."changedAt") OVER (PARTITION BY h."applicationId" ORDER BY h."changedAt")
               - h."changedAt"
             )) / 86400.0 AS days
      FROM "StageHistory" h
      JOIN "Application" a ON a.id = h."applicationId"
      WHERE a."userId" = ${userId}
    )
    SELECT status,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY days) AS median_days,
           COUNT(*) AS samples
    FROM spells
    WHERE days IS NOT NULL
    GROUP BY status
  `;

  return rows.map((row) => ({
    status: row.status,
    medianDays: Number(row.median_days),
    samples: Number(row.samples),
  }));
}

export type Headline = {
  total: number;
  applied: number;
  responded: number;
  interviewed: number;
  offers: number;
  rejected: number;
  stillWaiting: number;
  responseRate: number | null;
  interviewRate: number | null;
  /** Median days from applying to the first sign of life. */
  medianDaysToReply: number | null;
};

/** The numbers the page leads with. */
export async function getHeadline(userId: string): Promise<Headline> {
  const [row] = await prisma.$queryRaw<
    {
      total: bigint;
      applied: bigint;
      responded: bigint;
      interviewed: bigint;
      offers: bigint;
      rejected: bigint;
      median_days_to_reply: number | null;
    }[]
  >`
    WITH apps AS (
      SELECT a.id, a."appliedAt"
      FROM "Application" a
      WHERE a."userId" = ${userId}
    ),
    applied AS (
      SELECT ap.id, ap."appliedAt"
      FROM apps ap
      WHERE EXISTS (
        SELECT 1 FROM "StageHistory" h
        WHERE h."applicationId" = ap.id AND h."toStatus" = 'APPLIED'
      )
    ),
    flags AS (
      SELECT ap.id,
             ap."appliedAt",
             bool_or(h."toStatus" IN ('ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED')) AS responded,
             bool_or(h."toStatus" IN ('INTERVIEW', 'OFFER')) AS interviewed,
             bool_or(h."toStatus" = 'OFFER') AS offered,
             bool_or(h."toStatus" = 'REJECTED') AS was_rejected,
             MIN(h."changedAt") FILTER (
               WHERE h."toStatus" IN ('ONLINE_ASSESSMENT', 'INTERVIEW', 'OFFER', 'REJECTED')
             ) AS first_reply
      FROM applied ap
      LEFT JOIN "StageHistory" h ON h."applicationId" = ap.id
      GROUP BY ap.id, ap."appliedAt"
    )
    SELECT
      (SELECT COUNT(*) FROM apps) AS total,
      COUNT(*) AS applied,
      COUNT(*) FILTER (WHERE responded) AS responded,
      COUNT(*) FILTER (WHERE interviewed) AS interviewed,
      COUNT(*) FILTER (WHERE offered) AS offers,
      COUNT(*) FILTER (WHERE was_rejected) AS rejected,
      percentile_cont(0.5) WITHIN GROUP (
        ORDER BY EXTRACT(EPOCH FROM (first_reply - "appliedAt")) / 86400.0
      ) FILTER (WHERE first_reply IS NOT NULL AND "appliedAt" IS NOT NULL) AS median_days_to_reply
    FROM flags
  `;

  const applied = Number(row?.applied ?? 0);
  const responded = Number(row?.responded ?? 0);
  const interviewed = Number(row?.interviewed ?? 0);

  return {
    total: Number(row?.total ?? 0),
    applied,
    responded,
    interviewed,
    offers: Number(row?.offers ?? 0),
    rejected: Number(row?.rejected ?? 0),
    stillWaiting: applied - responded,
    responseRate: applied === 0 ? null : responded / applied,
    interviewRate: applied === 0 ? null : interviewed / applied,
    medianDaysToReply:
      row?.median_days_to_reply === null || row?.median_days_to_reply === undefined
        ? null
        : Number(row.median_days_to_reply),
  };
}

export type MatchStats = {
  /** Applications with at least one match run against them. */
  scored: number;
  /** Mean of the latest score per application. Null when nothing is scored. */
  averageScore: number | null;
  /** Mean score of applications that reached an interview. */
  averageWhereInterviewed: number | null;
  /** Mean score of applications that applied and did not reach one. */
  averageWhereNot: number | null;
  /** How many applications each of the two averages is based on. */
  interviewedCount: number;
  notInterviewedCount: number;
};

/**
 * Resume match scores, and whether they predict anything.
 *
 * The average on its own is close to useless — it says how generous the
 * scorer is, not how the search is going. Splitting it by outcome asks the
 * only question worth asking of a matcher: do the applications it scored
 * highly actually get further?
 *
 * The honest caveat belongs with the numbers, and the counts are returned
 * so the page can print them. A gap of fifteen points between two groups
 * of three applications means nothing at all.
 *
 * Only the *latest* score per application counts, via the pointer the
 * application already holds. Averaging every run would weight an
 * application the user re-checked five times five times as heavily.
 */
export async function getMatchStats(userId: string): Promise<MatchStats> {
  const [row] = await prisma.$queryRaw<
    {
      scored: bigint;
      average_score: number | null;
      avg_interviewed: number | null;
      avg_not: number | null;
      interviewed_count: bigint;
      not_count: bigint;
    }[]
  >`
    WITH scored AS (
      SELECT a.id, m.score,
             EXISTS (
               SELECT 1 FROM "StageHistory" h
               WHERE h."applicationId" = a.id
                 AND h."toStatus" IN ('INTERVIEW', 'OFFER')
             ) AS interviewed
      FROM "Application" a
      JOIN "MatchResult" m ON m.id = a."latestMatchResultId"
      WHERE a."userId" = ${userId}
    )
    SELECT COUNT(*) AS scored,
           AVG(score) AS average_score,
           AVG(score) FILTER (WHERE interviewed) AS avg_interviewed,
           AVG(score) FILTER (WHERE NOT interviewed) AS avg_not,
           COUNT(*) FILTER (WHERE interviewed) AS interviewed_count,
           COUNT(*) FILTER (WHERE NOT interviewed) AS not_count
    FROM scored
  `;

  const toNumber = (value: number | null | undefined) =>
    value === null || value === undefined ? null : Number(value);

  return {
    scored: Number(row?.scored ?? 0),
    averageScore: toNumber(row?.average_score),
    averageWhereInterviewed: toNumber(row?.avg_interviewed),
    averageWhereNot: toNumber(row?.avg_not),
    interviewedCount: Number(row?.interviewed_count ?? 0),
    notInterviewedCount: Number(row?.not_count ?? 0),
  };
}
