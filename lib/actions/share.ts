"use server";

import { refresh } from "next/cache";

import { failure, invalid, notFound, success, type ActionResult } from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { generateShareToken } from "@/lib/share/token";
import { createShareLinkSchema } from "@/lib/validations/share";

/**
 * Creating and closing share links.
 *
 * A share link is the one thing in HireTrack that makes private data
 * readable without a session, so both actions here are written to fail in
 * the safe direction:
 *
 *   - the token is generated on the server and never accepted from the
 *     client, so a caller cannot choose a guessable one
 *   - revoking is a `updateMany` with the owner in the WHERE clause, so a
 *     borrowed id closes nothing and says so
 *   - revoking is a soft delete. The row stays, with its view count, because
 *     "was this ever opened, and when" is a question people ask after they
 *     close a link, not before
 */

/** How many live links one account may hold at once. */
const MAX_ACTIVE_LINKS = 10;

const DAY_MS = 24 * 60 * 60 * 1000;

export async function createShareLinkAction(
  input: unknown,
): Promise<ActionResult<{ token: string }>> {
  const user = await requireUser();
  const parsed = createShareLinkSchema.safeParse(input);

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const { label, expiresInDays } = parsed.data;

  /*
   * A ceiling on live links. Not a security boundary — it is a tidiness
   * one: a list of forty links nobody remembers creating is a list nobody
   * audits, and an unaudited link is the one that stays open.
   */
  const active = await prisma.shareLink.count({
    where: {
      userId: user.id,
      revokedAt: null,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });

  if (active >= MAX_ACTIVE_LINKS) {
    return failure(
      `You have ${MAX_ACTIVE_LINKS} live links already. Close one you are not using before making another.`,
    );
  }

  try {
    const link = await prisma.shareLink.create({
      data: {
        userId: user.id,
        token: generateShareToken(),
        label,
        expiresAt: expiresInDays > 0 ? new Date(Date.now() + expiresInDays * DAY_MS) : null,
      },
      select: { token: true },
    });

    refresh();

    return success({ token: link.token });
  } catch (error) {
    console.error("share.create failed", {
      userId: user.id,
      error: error instanceof Error ? error.name : "unknown",
    });

    return failure("The link could not be created. Try again.");
  }
}

/**
 * Close a link.
 *
 * Takes effect on the next request to it: the public page checks `revokedAt`
 * on every load rather than trusting anything cached, so there is no window
 * in which a closed link still opens.
 */
export async function revokeShareLinkAction(linkId: unknown): Promise<ActionResult> {
  const user = await requireUser();

  if (typeof linkId !== "string" || linkId.length === 0) {
    return notFound();
  }

  const { count } = await prisma.shareLink.updateMany({
    where: { id: linkId, userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  if (count === 0) {
    return notFound();
  }

  refresh();

  return success(null);
}
