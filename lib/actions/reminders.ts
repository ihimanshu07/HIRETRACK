"use server";

import { refresh } from "next/cache";

import {
  failure,
  invalid,
  notFound,
  success,
  type ActionResult,
} from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { idSchema } from "@/lib/validations/application";
import { getUserPreferences } from "@/lib/data/users";
import { makeReminderSchema } from "@/lib/validations/reminder";

/**
 * Reminder mutations.
 *
 * A reminder is reached only through its application, and every statement
 * below names the owner: `where: { id, application: { userId } }`. An id that
 * belongs to someone else matches no rows, so `updateMany`/`deleteMany` report
 * a count of 0 and the action answers `notFound()` — the same answer a genuinely
 * missing id gets, so no response distinguishes "yours" from "exists".
 */

export async function createReminderAction(
  rawApplicationId: unknown,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const applicationId = idSchema.safeParse(rawApplicationId);

  // The wall-clock string is read in the user's configured zone, exactly as
  // the form read it, so the stored instant is the moment they meant.
  const { timezone } = await getUserPreferences(user.id);
  const parsed = makeReminderSchema(timezone).safeParse(input);

  if (!applicationId.success) {
    return notFound();
  }

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  try {
    // The parent must be the caller's before anything is attached to it.
    const application = await prisma.application.findFirst({
      where: { id: applicationId.data, userId: user.id },
      select: { id: true },
    });

    if (!application) {
      return notFound();
    }

    const reminder = await prisma.reminder.create({
      data: { applicationId: application.id, ...parsed.data },
      select: { id: true },
    });

    refresh();

    return success({ id: reminder.id });
  } catch (error) {
    console.error("[reminders] create failed", error);
    return failure("Could not save the reminder. Please try again.");
  }
}

export async function updateReminderAction(
  rawId: unknown,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const id = idSchema.safeParse(rawId);

  const { timezone } = await getUserPreferences(user.id);
  const parsed = makeReminderSchema(timezone).safeParse(input);

  if (!id.success) {
    return notFound();
  }

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  try {
    const { count } = await prisma.reminder.updateMany({
      // Re-notify if the date moved: a reminder the digest already mentioned
      // and the user then pushed out is a new reminder as far as mail goes.
      where: { id: id.data, application: { userId: user.id } },
      data: { ...parsed.data, lastNotifiedAt: null },
    });

    if (count === 0) {
      return notFound();
    }

    refresh();

    return success({ id: id.data });
  } catch (error) {
    console.error("[reminders] update failed", error);
    return failure("Could not save the reminder. Please try again.");
  }
}

/** Marks a reminder done, or re-opens it. */
export async function setReminderCompletedAction(
  rawId: unknown,
  completed: boolean,
): Promise<ActionResult<{ id: string; completedAt: Date | null }>> {
  const user = await requireUser();

  const id = idSchema.safeParse(rawId);

  if (!id.success) {
    return notFound();
  }

  const completedAt = completed ? new Date() : null;

  try {
    const { count } = await prisma.reminder.updateMany({
      where: { id: id.data, application: { userId: user.id } },
      data: { completedAt },
    });

    if (count === 0) {
      return notFound();
    }

    refresh();

    return success({ id: id.data, completedAt });
  } catch (error) {
    console.error("[reminders] complete failed", error);
    return failure("Could not update the reminder. Please try again.");
  }
}

export async function deleteReminderAction(rawId: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const id = idSchema.safeParse(rawId);

  if (!id.success) {
    return notFound();
  }

  try {
    const { count } = await prisma.reminder.deleteMany({
      where: { id: id.data, application: { userId: user.id } },
    });

    if (count === 0) {
      return notFound();
    }

    refresh();

    return success({ id: id.data });
  } catch (error) {
    console.error("[reminders] delete failed", error);
    return failure("Could not delete the reminder. Please try again.");
  }
}
