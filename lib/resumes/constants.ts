/**
 * Limits for resume upload, shared by the client form and the server.
 *
 * The client copy exists so the browser can refuse a 40MB file without
 * uploading it first; the server copy is the one that actually decides.
 */

/** 5MB, as specified. Multipart overhead is allowed for in next.config.ts. */
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

/** Longest resume text we will store, after extraction. */
export const MAX_RESUME_CHARS = 60_000;

/** Shortest text that can plausibly be a resume rather than a failed parse. */
export const MIN_RESUME_CHARS = 120;

/** A name has to fit on a chip in the match dialog. */
export const MAX_RESUME_NAME_CHARS = 80;

export const ACCEPTED_MIME_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;

/** What the file input offers, and what the error message names. */
export const ACCEPTED_EXTENSIONS = [".pdf", ".docx"] as const;

export const ACCEPT_ATTRIBUTE = [...ACCEPTED_MIME_TYPES, ...ACCEPTED_EXTENSIONS].join(",");

export function formatBytes(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
