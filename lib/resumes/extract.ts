import "server-only";

import mammoth from "mammoth";

import type { ResumeSource } from "@/generated/prisma/enums";
import { installPdfGlobals } from "@/lib/resumes/pdf-globals";
import {
  MAX_RESUME_CHARS,
  MIN_RESUME_CHARS,
} from "@/lib/resumes/constants";

/**
 * Server-side text extraction from an uploaded resume.
 *
 * A resume is the most personal document this product will ever hold: names,
 * addresses, phone numbers, every employer someone has had. So the rule here
 * is absolute — **the extracted text is never logged**. Not at debug level,
 * not in an error path, not truncated "just for diagnostics". Errors carry a
 * reason code and the byte length, which is everything an operator needs to
 * tell a corrupt file from an empty one, and nothing that identifies anybody.
 *
 * The same rule governs callers: nothing downstream of this module may pass
 * `text` to console, telemetry or an exception message.
 */

export type ExtractionFailure =
  | "unsupported-type"
  | "empty"
  | "too-short"
  | "encrypted"
  | "unreadable"
  /** Our fault, not the file's. The upload is worth retrying. */
  | "server";

export type ExtractionResult =
  | { ok: true; text: string; source: ResumeSource; truncated: boolean }
  | { ok: false; reason: ExtractionFailure };

/**
 * Collapses the whitespace a PDF extractor leaves behind.
 *
 * PDF text comes out with hard line breaks mid-sentence and runs of spaces
 * from column layout. Neither the skill matcher nor TF-IDF cares about line
 * structure, so paragraphs are preserved and everything else is squeezed.
 */
function tidy(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    // Non-breaking and other exotic spaces read as word separators.
    .replace(/[  -​  　]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    // Three or more newlines is a page break, not a paragraph.
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Turns a parser failure into one of our reason codes.
 *
 * Every pdf.js failure that is not one of its own named exceptions arrives as
 * a plain `Error`, so the name alone cannot tell a password-protected file
 * from a missing worker module on the server. The message can, but a parser
 * message may quote the document, so it is matched against fixed library
 * text and then discarded: only the code it produces leaves this function.
 * Nothing here returns, logs or embeds the message itself.
 */
function classifyExtractionError(error: unknown): ExtractionFailure {
  if (!(error instanceof Error)) {
    return "unreadable";
  }

  // pdf.js names these itself, and the names carry no document text.
  if (error.name === "PasswordException") {
    return "encrypted";
  }

  /*
   * The worker module is missing from the deployment — see the tracing note
   * in next.config.ts. Telling the user their resume is corrupt when our own
   * Lambda is short a file is the wrong answer, and it cost real time once.
   */
  if (error.message.startsWith("Setting up fake worker failed")) {
    return "server";
  }

  return "unreadable";
}

async function extractPdf(bytes: Uint8Array): Promise<string> {
  /*
   * Imported here, not at the top of the file, and in this order.
   *
   * pdf.js reads `DOMMatrix` while its own module is still evaluating, so
   * the globals have to exist before `pdf-parse` is loaded — and a static
   * `import` cannot be preceded by a function call. See `pdf-globals.ts`:
   * without this, every PDF upload on Vercel died with "DOMMatrix is not
   * defined" before any byte was parsed.
   *
   * It also means a DOCX upload never pays to load pdf.js at all.
   */
  installPdfGlobals();

  const { PDFParse } = await import("pdf-parse");

  const parser = new PDFParse({ data: bytes, verbosity: 0 });

  try {
    const result = await parser.getText();

    return result.text;
  } finally {
    // Releases the pdf.js worker; skipping it leaks a worker per upload.
    await parser.destroy();
  }
}

async function extractDocx(bytes: Uint8Array): Promise<string> {
  // mammoth wants a Node Buffer. `extractRawText` skips style conversion,
  // which is right here: we want words, not markup.
  const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });

  return result.value;
}

/**
 * Pulls plain text out of a PDF or DOCX.
 *
 * `declaredType` is the browser's claim about the file and is not trusted on
 * its own — the extension is checked too, and ultimately the parser either
 * understands the bytes or it does not.
 */
export async function extractResumeText(
  bytes: Uint8Array,
  declaredType: string,
  fileName: string,
): Promise<ExtractionResult> {
  const lowerName = fileName.toLowerCase();
  const isPdf = declaredType === "application/pdf" || lowerName.endsWith(".pdf");
  const isDocx =
    declaredType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".docx");

  if (!isPdf && !isDocx) {
    return { ok: false, reason: "unsupported-type" };
  }

  // pdf.js transfers the ArrayBuffer to its worker and detaches it, so the
  // length has to be read before parsing or the error log says 0 bytes.
  const byteLength = bytes.byteLength;

  let raw: string;

  try {
    raw = isPdf ? await extractPdf(bytes) : await extractDocx(bytes);
  } catch (error) {
    const reason = classifyExtractionError(error);

    // Deliberately coarse: the error object from a parser can contain chunks
    // of the document, so only its name and our own code are kept.
    console.error("[resumes] extraction failed", {
      kind: isPdf ? "pdf" : "docx",
      bytes: byteLength,
      reason,
      error: error instanceof Error ? error.name : "unknown",
    });

    return { ok: false, reason };
  }

  const text = tidy(raw);

  if (text.length === 0) {
    return { ok: false, reason: "empty" };
  }

  // A scanned resume is an image; the parser returns a handful of stray
  // characters rather than failing, so length is the only signal there is.
  if (text.length < MIN_RESUME_CHARS) {
    return { ok: false, reason: "too-short" };
  }

  const truncated = text.length > MAX_RESUME_CHARS;

  return {
    ok: true,
    text: truncated ? text.slice(0, MAX_RESUME_CHARS) : text,
    source: isPdf ? "PDF" : "DOCX",
    truncated,
  };
}

/** What to show the user for each failure. Never includes file contents. */
export const EXTRACTION_MESSAGES: Record<ExtractionFailure, string> = {
  "unsupported-type": "That file type is not supported. Upload a PDF or a DOCX.",
  empty: "No text could be read from that file. If it is a scan, paste the text instead.",
  "too-short":
    "Only a few characters could be read. If the resume is a scanned image, paste the text instead.",
  encrypted:
    "That PDF is password-protected. Remove the password and upload it again, or paste the text instead.",
  unreadable: "That file could not be opened. It may be corrupt or password-protected.",
  server:
    "Something went wrong reading that file on our side — your file is probably fine. Please try again.",
};
