import { prisma } from "@/lib/db";
import type { MatchBreakdown } from "@/lib/matching/types";

/**
 * Read queries for match results.
 *
 * A `MatchResult` has no `userId` of its own — it hangs off an application,
 * which has one. So every query here reaches ownership through the relation,
 * `application: { userId }`, rather than trusting the application id it was
 * handed. The effect is the same as a join with the owner in the WHERE
 * clause: a borrowed id matches no rows.
 *
 * Note that `jobDescription` is deliberately absent from the list select.
 * The detail view needs it to show what was scored; a list of past runs does
 * not, and a 10k-character column fetched per row is pure payload.
 */

const MATCH_SELECT = {
  id: true,
  score: true,
  skillScore: true,
  similarityScore: true,
  matchedSkills: true,
  missingSkills: true,
  suggestions: true,
  suggestionsSource: true,
  breakdown: true,
  resumeName: true,
  resumeVersionId: true,
  jobDescription: true,
  createdAt: true,
} as const;

/**
 * The most recent match for one application.
 *
 * Read through `latestMatchResult` rather than ordering the whole history by
 * date: the application row already points at it, so this is one indexed
 * lookup instead of a sort over every run the user has ever made.
 */
export async function getLatestMatch(userId: string, applicationId: string) {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, userId },
    select: {
      latestMatchResult: { select: MATCH_SELECT },
    },
  });

  return application?.latestMatchResult ?? null;
}

/** Every run against one application, newest first. */
export function listMatches(userId: string, applicationId: string) {
  return prisma.matchResult.findMany({
    where: { applicationId, application: { userId } },
    select: MATCH_SELECT,
    orderBy: { createdAt: "desc" },
  });
}

export type MatchRecord = NonNullable<Awaited<ReturnType<typeof getLatestMatch>>>;

/**
 * Narrow the `Json` column back to the shape the engine wrote.
 *
 * Prisma types a `Json` field as `JsonValue`, which is honest — the database
 * cannot promise what is in there, and a row written by an older version of
 * the engine really might not match today's type. Rather than assert blindly,
 * this checks the fields the UI actually reads and returns null when they are
 * missing, so an old row degrades to "no breakdown available" instead of
 * crashing the page.
 */
export function parseBreakdown(value: unknown): MatchBreakdown | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const candidate = value as Partial<MatchBreakdown>;

  const looksRight =
    Array.isArray(candidate.skills) &&
    Array.isArray(candidate.unusedSkills) &&
    typeof candidate.skill === "object" &&
    candidate.skill !== null &&
    typeof candidate.similarity === "object" &&
    candidate.similarity !== null &&
    typeof candidate.weights === "object" &&
    candidate.weights !== null;

  return looksRight ? (candidate as MatchBreakdown) : null;
}
