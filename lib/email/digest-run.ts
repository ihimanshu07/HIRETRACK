import "server-only";

import { sendDigest, type DigestGroup } from "@/lib/email/digest";
import { listDigestCandidates, type DigestCandidate } from "@/lib/data/reminders";
import { prisma } from "@/lib/db";
import { endOfDayInZone, isValidTimeZone, startOfDayInZone } from "@/lib/time";

/**
 * The daily digest.
 *
 * Split out of the route handler so it can be run from a script or a test
 * without an HTTP request. One pass:
 *
 *   1. take every incomplete reminder due inside the horizon whose owner has
 *      opted in — one query, not one per user;
 *   2. group by user and keep only what is overdue or due before the end of
 *      *that user's* day, in their own zone;
 *   3. drop anything already emailed since their day began, so a second run
 *      on the same day is a no-op rather than a duplicate;
 *   4. send, then stamp `lastNotifiedAt` on exactly the reminders that went
 *      out — and only when delivery actually succeeded, so a failed send is
 *      retried by the next run instead of being silently swallowed.
 */

export type DigestRunResult = {
  candidates: number;
  usersConsidered: number;
  sent: number;
  skipped: number;
  failed: number;
  remindersNotified: number;
};

export async function runDailyDigest(
  now: Date = new Date(),
  baseUrl: string,
): Promise<DigestRunResult> {
  const candidates = await listDigestCandidates(now);

  const byUser = new Map<string, DigestCandidate[]>();

  for (const reminder of candidates) {
    const userId = reminder.application.user.id;
    const bucket = byUser.get(userId);

    if (bucket) {
      bucket.push(reminder);
    } else {
      byUser.set(userId, [reminder]);
    }
  }

  const result: DigestRunResult = {
    candidates: candidates.length,
    usersConsidered: byUser.size,
    sent: 0,
    skipped: 0,
    failed: 0,
    remindersNotified: 0,
  };

  for (const reminders of byUser.values()) {
    const user = reminders[0].application.user;

    // A stored zone that the runtime no longer knows must not break the run.
    const timezone = isValidTimeZone(user.timezone) ? user.timezone : "UTC";
    const dayStart = startOfDayInZone(now, timezone);
    const dayEnd = endOfDayInZone(now, timezone);

    const group: DigestGroup = { user: { ...user, timezone }, overdue: [], dueToday: [] };

    for (const reminder of reminders) {
      // Already in today's digest for this user.
      if (reminder.lastNotifiedAt && reminder.lastNotifiedAt >= dayStart) {
        continue;
      }

      if (reminder.dueAt < dayStart) {
        group.overdue.push(reminder);
      } else if (reminder.dueAt < dayEnd) {
        group.dueToday.push(reminder);
      }
      // Anything later than today's end is inside the horizon but not yet
      // this user's business, so it is left for a future run.
    }

    const included = [...group.overdue, ...group.dueToday];

    if (included.length === 0) {
      result.skipped += 1;
      continue;
    }

    const send = await sendDigest(group, baseUrl);

    if (!send.delivered && send.reason === "failed") {
      result.failed += 1;
      continue;
    }

    // `not-configured` counts as sent: the digest was produced and logged, and
    // stamping it keeps local runs idempotent in the same way a real one is.
    await prisma.reminder.updateMany({
      where: { id: { in: included.map((reminder) => reminder.id) } },
      data: { lastNotifiedAt: now },
    });

    result.sent += 1;
    result.remindersNotified += included.length;
  }

  return result;
}
