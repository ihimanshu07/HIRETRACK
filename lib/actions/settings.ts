"use server";

import { refresh } from "next/cache";

import { failure, invalid, success, type ActionResult } from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { digestSettingsSchema } from "@/lib/validations/reminder";

/**
 * Digest preferences.
 *
 * The id written here comes from the verified session, never from the form, so
 * there is no field a caller could set to edit somebody else's settings.
 */
export async function updateDigestSettingsAction(
  input: unknown,
): Promise<ActionResult<{ timezone: string; digestOptIn: boolean }>> {
  const user = await requireUser();

  const parsed = digestSettingsSchema.safeParse(input);

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  try {
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: parsed.data,
      select: { timezone: true, digestOptIn: true },
    });

    refresh();

    return success(updated);
  } catch (error) {
    console.error("[settings] update failed", error);
    return failure("Could not save your settings. Please try again.");
  }
}
