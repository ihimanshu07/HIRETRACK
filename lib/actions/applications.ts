"use server";

import { refresh } from "next/cache";

import type { Prisma } from "@/generated/prisma/client";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { isAppliedStatus, POSITION_STEP } from "@/lib/applications/constants";
import { needsRenormalisation } from "@/lib/applications/position";
import {
  failure,
  invalid,
  notFound,
  success,
  type ActionResult,
} from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { nextPositionInColumn } from "@/lib/data/applications";
import { prisma } from "@/lib/db";
import {
  applicationSchema,
  contactSchema,
  idSchema,
  moveApplicationSchema,
} from "@/lib/validations/application";

/**
 * Writes the stage transition for a status change, inside the caller's
 * transaction.
 *
 * Shared by the edit form and the board's drag-and-drop so there is exactly
 * one place that decides what a stage change means: a history row is always
 * appended, and a card that reaches an applied stage without an applied date
 * gets one.
 */
async function recordStatusChange(
  tx: Prisma.TransactionClient,
  options: {
    applicationId: string;
    userId: string;
    fromStatus: ApplicationStatus;
    toStatus: ApplicationStatus;
    currentAppliedAt: Date | null;
    note?: string;
    /** Leave undefined to append to the end of the destination column. */
    position?: number;
  },
): Promise<{ appliedAt?: Date; position: number }> {
  const { applicationId, userId, fromStatus, toStatus, currentAppliedAt, note } = options;

  await tx.stageHistory.create({
    data: { applicationId, fromStatus, toStatus, note },
  });

  const position =
    options.position ?? (await nextPositionInColumn(tx, userId, toStatus));

  return {
    appliedAt:
      !currentAppliedAt && isAppliedStatus(toStatus) ? new Date() : undefined,
    position,
  };
}

/**
 * Rewrites a column's positions as 1000, 2000, 3000… when repeated midpoint
 * inserts have squeezed two cards closer than `MIN_POSITION_GAP`.
 *
 * Cheap enough to check after every move: one indexed read of a single
 * column, and the rewrite only ever runs for the caller's own rows.
 */
export type CardPosition = { id: string; position: number };

async function renormaliseColumn(
  tx: Prisma.TransactionClient,
  userId: string,
  status: ApplicationStatus,
): Promise<CardPosition[] | null> {
  const cards = await tx.application.findMany({
    where: { userId, status },
    orderBy: { position: "asc" },
    select: { id: true, position: true },
  });

  if (!needsRenormalisation(cards.map((card) => card.position))) {
    return null;
  }

  const spaced = cards.map((card, index) => ({
    id: card.id,
    position: (index + 1) * POSITION_STEP,
  }));

  await Promise.all(
    spaced.map((card) =>
      tx.application.update({
        where: { id: card.id },
        data: { position: card.position },
      }),
    ),
  );

  // Handed back to the board so its optimistic state does not keep working
  // from positions the database has just replaced.
  return spaced;
}

export async function createApplicationAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const parsed = applicationSchema.safeParse(input);

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const values = parsed.data;

  try {
    const created = await prisma.$transaction(async (tx) => {
      const position = await nextPositionInColumn(tx, user.id, values.status);

      // A card created straight into an applied column still needs a date, or
      // the funnel analytics would never see it.
      const appliedAt =
        values.appliedAt ?? (isAppliedStatus(values.status) ? new Date() : null);

      return tx.application.create({
        data: {
          userId: user.id,
          company: values.company,
          role: values.role,
          status: values.status,
          source: values.source,
          jobUrl: values.jobUrl,
          location: values.location,
          salaryMin: values.salaryMin,
          salaryMax: values.salaryMax,
          salaryCurrency: values.salaryCurrency,
          resumeVersion: values.resumeVersion,
          jobDescription: values.jobDescription,
          notes: values.notes,
          appliedAt,
          position,
          // The opening row of the timeline: created, with no previous status.
          stageHistory: { create: { toStatus: values.status } },
        },
        select: { id: true },
      });
    });

    refresh();

    return success({ id: created.id });
  } catch (error) {
    console.error("[applications] create failed", error);
    return failure("Could not save the application. Please try again.");
  }
}

export async function updateApplicationAction(
  rawId: unknown,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const id = idSchema.safeParse(rawId);
  const parsed = applicationSchema.safeParse(input);

  if (!id.success) {
    return notFound();
  }

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const values = parsed.data;

  try {
    const result = await prisma.$transaction(async (tx) => {
      // Ownership is part of the lookup, so another user's id simply misses.
      const existing = await tx.application.findFirst({
        where: { id: id.data, userId: user.id },
        select: { id: true, status: true, appliedAt: true, position: true },
      });

      if (!existing) {
        return null;
      }

      const statusChanged = existing.status !== values.status;

      const transition = statusChanged
        ? await recordStatusChange(tx, {
            applicationId: existing.id,
            userId: user.id,
            fromStatus: existing.status,
            toStatus: values.status,
            currentAppliedAt: values.appliedAt ?? existing.appliedAt,
          })
        : null;

      await tx.application.update({
        where: { id: existing.id },
        data: {
          company: values.company,
          role: values.role,
          status: values.status,
          source: values.source,
          jobUrl: values.jobUrl ?? null,
          location: values.location ?? null,
          salaryMin: values.salaryMin ?? null,
          salaryMax: values.salaryMax ?? null,
          salaryCurrency: values.salaryCurrency,
          resumeVersion: values.resumeVersion ?? null,
          jobDescription: values.jobDescription ?? null,
          notes: values.notes ?? null,
          appliedAt: values.appliedAt ?? transition?.appliedAt ?? existing.appliedAt,
          // Moving column puts the card at the end of its new one.
          position: transition?.position ?? existing.position,
        },
      });

      return existing.id;
    });

    if (!result) {
      return notFound();
    }

    refresh();

    return success({ id: result });
  } catch (error) {
    console.error("[applications] update failed", error);
    return failure("Could not save your changes. Please try again.");
  }
}

export async function deleteApplicationAction(rawId: unknown): Promise<ActionResult> {
  const user = await requireUser();

  const id = idSchema.safeParse(rawId);

  if (!id.success) {
    return notFound();
  }

  try {
    // deleteMany with both ids avoids a read-then-delete race, and returns 0
    // rather than throwing when the record is not the caller's.
    const { count } = await prisma.application.deleteMany({
      where: { id: id.data, userId: user.id },
    });

    if (count === 0) {
      return notFound();
    }

    refresh();

    return success(null);
  } catch (error) {
    console.error("[applications] delete failed", error);
    return failure("Could not delete the application. Please try again.");
  }
}

/**
 * Moves a card to a new column and/or position.
 *
 * `position` comes from the client as the midpoint between the cards the user
 * dropped between. It is only ever a sort key, so a hostile value can reorder
 * the caller's own board and nothing else.
 */
export async function moveApplicationAction(
  input: unknown,
): Promise<ActionResult<{ id: string; positions: CardPosition[] | null }>> {
  const user = await requireUser();

  const parsed = moveApplicationSchema.safeParse(input);

  if (!parsed.success) {
    return failure("That move could not be applied.");
  }

  const { id, status, position } = parsed.data;

  try {
    const moved = await prisma.$transaction(async (tx) => {
      const existing = await tx.application.findFirst({
        where: { id, userId: user.id },
        select: { id: true, status: true, appliedAt: true },
      });

      if (!existing) {
        return null;
      }

      const transition =
        existing.status !== status
          ? await recordStatusChange(tx, {
              applicationId: existing.id,
              userId: user.id,
              fromStatus: existing.status,
              toStatus: status,
              currentAppliedAt: existing.appliedAt,
              note: "Moved on the board",
              position,
            })
          : null;

      await tx.application.update({
        where: { id: existing.id },
        data: {
          status,
          position,
          ...(transition?.appliedAt ? { appliedAt: transition.appliedAt } : {}),
        },
      });

      const positions = await renormaliseColumn(tx, user.id, status);

      return { id: existing.id, positions };
    });

    if (!moved) {
      return notFound();
    }

    return success(moved);
  } catch (error) {
    console.error("[applications] move failed", error);
    return failure("Could not move the card. Please try again.");
  }
}

// ---------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------

export async function createContactAction(
  rawApplicationId: unknown,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const applicationId = idSchema.safeParse(rawApplicationId);
  const parsed = contactSchema.safeParse(input);

  if (!applicationId.success) {
    return notFound();
  }

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  try {
    // Confirms the parent application is the caller's before attaching.
    const application = await prisma.application.findFirst({
      where: { id: applicationId.data, userId: user.id },
      select: { id: true },
    });

    if (!application) {
      return notFound();
    }

    const contact = await prisma.contact.create({
      data: { applicationId: application.id, ...parsed.data },
      select: { id: true },
    });

    refresh();

    return success({ id: contact.id });
  } catch (error) {
    console.error("[contacts] create failed", error);
    return failure("Could not save the contact. Please try again.");
  }
}

export async function updateContactAction(
  rawId: unknown,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const id = idSchema.safeParse(rawId);
  const parsed = contactSchema.safeParse(input);

  if (!id.success) {
    return notFound();
  }

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  try {
    // The nested filter walks contact -> application -> user, so ownership is
    // enforced by the query rather than by a follow-up check.
    const { count } = await prisma.contact.updateMany({
      where: { id: id.data, application: { userId: user.id } },
      data: {
        name: parsed.data.name,
        role: parsed.data.role ?? null,
        email: parsed.data.email ?? null,
        linkedinUrl: parsed.data.linkedinUrl ?? null,
        phone: parsed.data.phone ?? null,
        notes: parsed.data.notes ?? null,
      },
    });

    if (count === 0) {
      return notFound();
    }

    refresh();

    return success({ id: id.data });
  } catch (error) {
    console.error("[contacts] update failed", error);
    return failure("Could not save your changes. Please try again.");
  }
}

export async function deleteContactAction(rawId: unknown): Promise<ActionResult> {
  const user = await requireUser();

  const id = idSchema.safeParse(rawId);

  if (!id.success) {
    return notFound();
  }

  try {
    const { count } = await prisma.contact.deleteMany({
      where: { id: id.data, application: { userId: user.id } },
    });

    if (count === 0) {
      return notFound();
    }

    refresh();

    return success(null);
  } catch (error) {
    console.error("[contacts] delete failed", error);
    return failure("Could not delete the contact. Please try again.");
  }
}
