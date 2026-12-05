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
import { EXTRACTION_MESSAGES, extractResumeText } from "@/lib/resumes/extract";
import { MAX_RESUME_CHARS } from "@/lib/resumes/constants";
import {
  pastedResumeSchema,
  renameResumeSchema,
  resumeIdSchema,
  uploadResumeSchema,
} from "@/lib/validations/resume";

/**
 * Resume mutations.
 *
 * Two rules hold throughout this file:
 *
 *   1. Every statement names the owner. `userId` comes from the verified
 *      session, never from the client, and sits in the WHERE clause of every
 *      read and write. A borrowed id matches no rows, so `updateMany` and
 *      `deleteMany` report 0 and the action answers `notFound()` — the same
 *      answer a genuinely missing id gets.
 *
 *   2. Resume text is never logged. Not the text, not a prefix of it, not a
 *      length-bounded sample. Errors below carry codes and counts only.
 */

/** Postgres unique-constraint violation, as surfaced by Prisma. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

const DUPLICATE_NAME = {
  ok: false as const,
  fieldErrors: { name: "You already have a resume with that name" },
};

type SaveInput = {
  userId: string;
  name: string;
  text: string;
  source: "PDF" | "DOCX" | "PASTED";
  fileName: string | null;
};

async function saveResume({ userId, name, text, source, fileName }: SaveInput) {
  return prisma.resumeVersion.create({
    data: { userId, name, text, source, fileName, charCount: text.length },
    select: { id: true, name: true },
  });
}

/**
 * Upload a PDF or DOCX.
 *
 * The file arrives as FormData, so the size limit is enforced twice: once by
 * the platform (`experimental.serverActions.bodySizeLimit`, which rejects the
 * request outright) and once here by Zod, which is what produces a readable
 * message for a file that slipped under that ceiling.
 */
export async function uploadResumeAction(
  formData: FormData,
): Promise<ActionResult<{ id: string; name: string; truncated: boolean }>> {
  const user = await requireUser();

  const parsed = uploadResumeSchema.safeParse({
    name: formData.get("name"),
    file: formData.get("file"),
  });

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const { name, file } = parsed.data;
  const bytes = new Uint8Array(await file.arrayBuffer());

  const extracted = await extractResumeText(bytes, file.type, file.name);

  if (!extracted.ok) {
    return { ok: false, fieldErrors: { file: EXTRACTION_MESSAGES[extracted.reason] } };
  }

  try {
    const resume = await saveResume({
      userId: user.id,
      name,
      text: extracted.text,
      source: extracted.source,
      fileName: file.name,
    });

    refresh();

    return success({ ...resume, truncated: extracted.truncated });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return DUPLICATE_NAME;
    }

    // No text, no file name: just enough to know a write failed.
    console.error("[resumes] save failed", {
      userId: user.id,
      source: extracted.source,
      error: error instanceof Error ? error.name : "unknown",
    });

    return failure("Could not save that resume. Please try again.");
  }
}

/** Paste the text instead — the fallback for a scanned or exotic file. */
export async function createPastedResumeAction(
  input: unknown,
): Promise<ActionResult<{ id: string; name: string; truncated: boolean }>> {
  const user = await requireUser();

  const parsed = pastedResumeSchema.safeParse(input);

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const { name, text } = parsed.data;

  try {
    const resume = await saveResume({
      userId: user.id,
      name,
      text: text.slice(0, MAX_RESUME_CHARS),
      source: "PASTED",
      fileName: null,
    });

    refresh();

    return success({ ...resume, truncated: false });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return DUPLICATE_NAME;
    }

    console.error("[resumes] save failed", {
      userId: user.id,
      source: "PASTED",
      error: error instanceof Error ? error.name : "unknown",
    });

    return failure("Could not save that resume. Please try again.");
  }
}

export async function renameResumeAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const parsed = renameResumeSchema.safeParse(input);

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const { id, name } = parsed.data;

  try {
    const { count } = await prisma.resumeVersion.updateMany({
      where: { id, userId: user.id },
      data: { name },
    });

    if (count === 0) {
      return notFound();
    }
  } catch (error) {
    if (isUniqueViolation(error)) {
      return DUPLICATE_NAME;
    }

    throw error;
  }

  refresh();

  return success({ id });
}

/**
 * Delete a resume.
 *
 * Past match results survive: `MatchResult.resumeVersionId` is nullable with
 * `onDelete: SetNull` and the resume's name was snapshotted onto the result
 * when it was scored. Deleting the resume removes the text, not the history.
 */
export async function deleteResumeAction(rawId: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireUser();

  const id = resumeIdSchema.safeParse(rawId);

  if (!id.success) {
    return invalid(id.error.issues);
  }

  const { count } = await prisma.resumeVersion.deleteMany({
    where: { id: id.data, userId: user.id },
  });

  if (count === 0) {
    return notFound();
  }

  refresh();

  return success({ id: id.data });
}
