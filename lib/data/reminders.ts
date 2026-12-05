import { prisma } from "@/lib/db";
import { DIGEST_HORIZON_HOURS } from "@/lib/reminders/constants";

/**
 * Read queries for reminders.
 *
 * A reminder has no `userId` of its own: it belongs to an application, which
 * belongs to a user. Every query here therefore filters on
 * `application: { userId }`, which Prisma compiles to a join with the owner in
 * the WHERE clause. The filter is the authorization — nothing is fetched by
 * reminder id alone and checked afterwards.
 */

const REMINDER_SELECT = {
  id: true,
  type: true,
  dueAt: true,
  note: true,
  completedAt: true,
  createdAt: true,
  application: {
    select: { id: true, company: true, role: true, status: true },
  },
} as const;

export function listReminders(userId: string) {
  return prisma.reminder.findMany({
    where: { application: { userId } },
    select: REMINDER_SELECT,
    orderBy: [{ completedAt: "asc" }, { dueAt: "asc" }],
  });
}

export type ReminderListItem = Awaited<ReturnType<typeof listReminders>>[number];

/** Open reminders already past due, for the dashboard badge. */
export function countOverdueReminders(userId: string, now: Date = new Date()) {
  return prisma.reminder.count({
    where: { application: { userId }, completedAt: null, dueAt: { lt: now } },
  });
}

/**
 * Candidate reminders for the daily digest, across every opted-in user.
 *
 * Deliberately broad: it takes everything incomplete and due inside the
 * horizon, and the caller narrows it per user with that user's own time zone.
 * Doing the zone arithmetic in SQL would mean trusting a stored string inside
 * a query; doing it here keeps it in typed code.
 */
export function listDigestCandidates(now: Date = new Date()) {
  const horizon = new Date(now.getTime() + DIGEST_HORIZON_HOURS * 60 * 60 * 1000);

  return prisma.reminder.findMany({
    where: {
      completedAt: null,
      dueAt: { lte: horizon },
      application: { user: { digestOptIn: true } },
    },
    select: {
      id: true,
      type: true,
      dueAt: true,
      note: true,
      lastNotifiedAt: true,
      application: {
        select: {
          id: true,
          company: true,
          role: true,
          status: true,
          user: { select: { id: true, email: true, name: true, timezone: true } },
        },
      },
    },
    orderBy: { dueAt: "asc" },
  });
}

export type DigestCandidate = Awaited<ReturnType<typeof listDigestCandidates>>[number];
