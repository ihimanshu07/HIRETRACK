import type { Prisma } from "@/generated/prisma/client";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { POSITION_STEP } from "@/lib/applications/constants";
import { prisma } from "@/lib/db";
import { wallClockToInstant } from "@/lib/time";
import type { ApplicationFilters } from "@/lib/validations/filters";

/**
 * Read queries for applications.
 *
 * Every function here takes a `userId` and puts it in the WHERE clause. None
 * of them look a record up by id alone and compare the owner afterwards: the
 * filter is the authorization, so a wrong owner yields nothing instead of a
 * row that still has to be rejected.
 */

export const APPLICATION_LIST_SELECT = {
  id: true,
  company: true,
  role: true,
  status: true,
  source: true,
  location: true,
  jobUrl: true,
  salaryMin: true,
  salaryMax: true,
  salaryCurrency: true,
  resumeVersion: true,
  appliedAt: true,
  position: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ApplicationSelect;

export type ApplicationListItem = Prisma.ApplicationGetPayload<{
  select: typeof APPLICATION_LIST_SELECT;
}>;

export function listApplications(userId: string) {
  return prisma.application.findMany({
    where: { userId },
    select: APPLICATION_LIST_SELECT,
    orderBy: [{ updatedAt: "desc" }],
  });
}

/** Board shape: every card, ordered within its column. */
export function listApplicationsForBoard(userId: string) {
  return prisma.application.findMany({
    where: { userId },
    select: {
      ...APPLICATION_LIST_SELECT,
      _count: { select: { contacts: true, reminders: true } },
      // One number, from the row the application already points at — no
      // extra query and no sort over the whole match history.
      latestMatchResult: { select: { score: true } },
    },
    orderBy: [{ status: "asc" }, { position: "asc" }],
  });
}

export type BoardCard = Awaited<ReturnType<typeof listApplicationsForBoard>>[number];

/** Full detail, including the timeline, contacts and reminders. */
export function getApplication(id: string, userId: string) {
  return prisma.application.findFirst({
    where: { id, userId },
    include: {
      stageHistory: { orderBy: { changedAt: "desc" } },
      contacts: { orderBy: { createdAt: "asc" } },
      reminders: { orderBy: [{ completedAt: "asc" }, { dueAt: "asc" }] },
    },
  });
}

export type ApplicationDetail = NonNullable<Awaited<ReturnType<typeof getApplication>>>;

/**
 * The position for a card appended to the end of a column.
 *
 * Positions are spaced by `POSITION_STEP` so a later drop between two cards
 * can take their midpoint without renumbering the column.
 */
export async function nextPositionInColumn(
  tx: Prisma.TransactionClient,
  userId: string,
  status: ApplicationStatus,
): Promise<number> {
  const last = await tx.application.findFirst({
    where: { userId, status },
    orderBy: { position: "desc" },
    select: { position: true },
  });

  return (last?.position ?? 0) + POSITION_STEP;
}

/**
 * The list, narrowed.
 *
 * Built as a Prisma `where` object rather than raw SQL: every value arrives
 * through `parseApplicationFilters`, and Prisma parameterises what it is
 * given, so the search term cannot reach the database as syntax.
 *
 * `userId` is the first clause and is never optional — a filter is a view of
 * your own applications, so narrowing can only ever remove rows from a set
 * that was already yours.
 */
export function buildApplicationWhere(
  userId: string,
  filters: ApplicationFilters,
  timeZone: string,
): Prisma.ApplicationWhereInput {
  const where: Prisma.ApplicationWhereInput = { userId };

  /*
   * One term, matched against the fields a person would have in mind when
   * they type it. Notes are included because "the one where they mentioned
   * relocation" is a real way to look for an application, and notes are the
   * only place that sentence exists.
   *
   * `mode: "insensitive"` is a Postgres ILIKE. It does not use an index, which
   * is the right trade here: this is one person's own applications, a few
   * hundred rows at the very most.
   */
  if (filters.q) {
    const contains = { contains: filters.q, mode: "insensitive" } as const;

    where.OR = [
      { company: contains },
      { role: contains },
      { location: contains },
      { notes: contains },
    ];
  }

  if (filters.status) {
    where.status = filters.status;
  }

  if (filters.source) {
    where.source = filters.source;
  }

  /*
   * Dates are days in the user's zone, not instants. "Applied on the 5th"
   * has to mean the whole of the 5th where they are sitting, or an
   * application entered at nine in the evening falls out of its own day.
   */
  if (filters.from || filters.to) {
    const appliedAt: Prisma.DateTimeFilter = {};

    if (filters.from) {
      const start = wallClockToInstant(`${filters.from}T00:00`, timeZone);

      if (start) {
        appliedAt.gte = start;
      }
    }

    if (filters.to) {
      const end = wallClockToInstant(`${filters.to}T23:59:59`, timeZone);

      if (end) {
        appliedAt.lte = end;
      }
    }

    /*
     * A date filter implies "has been applied to", so a Wishlist row with no
     * applied date is out. Leaving nulls in would put rows with no date at
     * all inside a date range, which is not what anyone means.
     */
    if (appliedAt.gte || appliedAt.lte) {
      where.appliedAt = appliedAt;
    }
  }

  return where;
}

export function searchApplications(
  userId: string,
  filters: ApplicationFilters,
  timeZone: string,
) {
  return prisma.application.findMany({
    where: buildApplicationWhere(userId, filters, timeZone),
    select: APPLICATION_LIST_SELECT,
    orderBy: [{ updatedAt: "desc" }],
  });
}

/** How many applications the user has in total, filters aside. */
export function countApplications(userId: string) {
  return prisma.application.count({ where: { userId } });
}
