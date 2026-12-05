import type { ApplicationStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/db";
import { looksLikeShareToken } from "@/lib/share/token";

/**
 * Reads for share links.
 *
 * Two very different callers live here, and the difference is the point:
 *
 *   - the owner's list, scoped by `userId` like every other query in the app
 *   - the public lookup, which has no user at all and is authorized solely
 *     by possession of the token
 *
 * The public one is the only query in HireTrack that returns another
 * person's data to someone who is not signed in, so what it selects is as
 * important as what it filters on. It reads the applications directly rather
 * than reusing `APPLICATION_LIST_SELECT`, so that adding a column to the
 * private list can never quietly add it to the public page.
 */

export function listShareLinks(userId: string) {
  return prisma.shareLink.findMany({
    where: { userId },
    select: {
      id: true,
      token: true,
      label: true,
      expiresAt: true,
      revokedAt: true,
      lastViewedAt: true,
      viewCount: true,
      createdAt: true,
    },
    orderBy: [{ revokedAt: "asc" }, { createdAt: "desc" }],
  });
}

export type ShareLinkRecord = Awaited<ReturnType<typeof listShareLinks>>[number];

/** Why a token did not open a board. Each gets its own sentence on the page. */
export type ShareFailure = "unknown" | "revoked" | "expired";

export type SharedBoard = {
  ownerName: string | null;
  label: string | null;
  createdAt: Date;
  applications: {
    id: string;
    company: string;
    role: string;
    status: ApplicationStatus;
    appliedAt: Date | null;
  }[];
};

/**
 * The public read.
 *
 * Deliberately narrow. A viewer sees the company, the role, the stage and
 * the date applied — enough for "how is it going" and nothing more. Not
 * included, on purpose:
 *
 *   salary        — compensation is private even from someone you trust
 *   notes         — written to yourself, often about the people interviewing
 *   contacts      — somebody else's name and email, which is not yours to publish
 *   reminders     — your calendar
 *   match scores  — and with them, that you keep a resume here at all
 *
 * The distinction between a revoked link and an expired one is kept because
 * they need different sentences: one was closed on purpose and the viewer
 * should ask for a new one; the other just ran out.
 */
export async function getSharedBoard(
  token: string,
): Promise<{ ok: true; board: SharedBoard } | { ok: false; failure: ShareFailure }> {
  if (!looksLikeShareToken(token)) {
    return { ok: false, failure: "unknown" };
  }

  const link = await prisma.shareLink.findUnique({
    where: { token },
    select: {
      id: true,
      userId: true,
      label: true,
      expiresAt: true,
      revokedAt: true,
      createdAt: true,
      user: { select: { name: true } },
    },
  });

  if (!link) {
    return { ok: false, failure: "unknown" };
  }

  if (link.revokedAt) {
    return { ok: false, failure: "revoked" };
  }

  if (link.expiresAt && link.expiresAt.getTime() <= Date.now()) {
    return { ok: false, failure: "expired" };
  }

  const applications = await prisma.application.findMany({
    where: { userId: link.userId },
    select: { id: true, company: true, role: true, status: true, appliedAt: true },
    orderBy: [{ status: "asc" }, { position: "asc" }],
  });

  return {
    ok: true,
    board: {
      ownerName: link.user.name,
      label: link.label,
      createdAt: link.createdAt,
      applications,
    },
  };
}

/**
 * Record that someone looked.
 *
 * Separate from the read and deliberately not awaited by the render: a
 * counter must never be the reason a page fails to load, and the owner's
 * "last viewed" is worth nothing if it costs the viewer a round trip. Errors
 * are swallowed for the same reason.
 */
export async function recordShareView(token: string): Promise<void> {
  try {
    await prisma.shareLink.updateMany({
      where: { token, revokedAt: null },
      data: { viewCount: { increment: 1 }, lastViewedAt: new Date() },
    });
  } catch (error) {
    console.error("share.view failed", {
      error: error instanceof Error ? error.name : "unknown",
    });
  }
}
