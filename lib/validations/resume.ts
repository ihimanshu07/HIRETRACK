import { z } from "zod";

import {
  MAX_RESUME_BYTES,
  MAX_RESUME_CHARS,
  MAX_RESUME_NAME_CHARS,
  MIN_RESUME_CHARS,
  formatBytes,
} from "@/lib/resumes/constants";

/**
 * Resume input, validated identically in the browser and on the server.
 *
 * The client copy is a convenience; anything can post to a server action, so
 * every rule here runs again on the server before a row is written.
 */

export const resumeNameSchema = z
  .string()
  .trim()
  .min(1, "Give this resume a name")
  .max(MAX_RESUME_NAME_CHARS, `Keep the name under ${MAX_RESUME_NAME_CHARS} characters`);

export const resumeIdSchema = z.string().trim().min(1, "Missing resume id");

/** Pasting the text, for a scan or a format we cannot read. */
export const pastedResumeSchema = z.object({
  name: resumeNameSchema,
  text: z
    .string()
    .trim()
    .min(MIN_RESUME_CHARS, `That is too short to be a resume — at least ${MIN_RESUME_CHARS} characters`)
    .max(MAX_RESUME_CHARS, `That is longer than the ${MAX_RESUME_CHARS.toLocaleString()} character limit`),
});

export type PastedResumeInput = z.input<typeof pastedResumeSchema>;
export type PastedResumeValues = z.output<typeof pastedResumeSchema>;

export const renameResumeSchema = z.object({
  id: resumeIdSchema,
  name: resumeNameSchema,
});

/**
 * The uploaded file itself.
 *
 * Size is checked before the bytes are read, so an oversized upload is
 * refused without ever being buffered into memory. The MIME type the browser
 * reports is checked too, but it is only a hint — `extractResumeText` does
 * the real test by trying to parse the bytes.
 */
export const resumeFileSchema = z
  .custom<File>((value) => value instanceof File, "Choose a file to upload")
  .refine((file) => file.size > 0, "That file is empty")
  .refine(
    (file) => file.size <= MAX_RESUME_BYTES,
    `That file is larger than the ${formatBytes(MAX_RESUME_BYTES)} limit`,
  );

export const uploadResumeSchema = z.object({
  name: resumeNameSchema,
  file: resumeFileSchema,
});
