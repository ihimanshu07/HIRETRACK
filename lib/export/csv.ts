/**
 * CSV, written carefully.
 *
 * Two problems that a naive `rows.map((r) => r.join(","))` gets wrong, and
 * both of them matter here because every value in the file was typed by a
 * person into a notes field:
 *
 *  1. Quoting. RFC 4180: a field containing a comma, a quote or a newline is
 *     wrapped in quotes, and a quote inside it is doubled. A job title with
 *     a comma in it otherwise silently becomes two columns.
 *
 *  2. Formula injection. A spreadsheet treats a cell beginning with `=`,
 *     `+`, `-`, `@`, tab or carriage return as a formula, so a note reading
 *     `=HYPERLINK(...)` executes when the file is opened. This file is the
 *     user's own data, so the risk is mostly theoretical — but it costs one
 *     apostrophe to make it impossible, and an exported file travels: it
 *     gets mailed to a spouse, opened on a work laptop, uploaded to Sheets.
 */

/** The characters a spreadsheet reads as "this cell is code". */
const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

/**
 * One field, safe to put between commas.
 *
 * The leading apostrophe is the conventional neutraliser: Excel and Sheets
 * both read it as "the rest is text" and do not display it.
 */
export function escapeCsvField(value: unknown): string {
  if (value === null || value === undefined) {
    return "";
  }

  let text = String(value);

  if (FORMULA_PREFIXES.some((prefix) => text.startsWith(prefix))) {
    text = `'${text}`;
  }

  if (/[",\n\r]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }

  return text;
}

/**
 * Rows to a CSV document.
 *
 * CRLF line endings, as the RFC specifies — it is what Excel expects, and
 * every tool that reads LF reads CRLF too.
 */
export function toCsv(rows: readonly (readonly unknown[])[]): string {
  return rows.map((row) => row.map(escapeCsvField).join(",")).join("\r\n");
}

/**
 * A byte-order mark, so Excel on Windows reads the file as UTF-8.
 *
 * Without it Excel guesses the local code page and a résumé becomes a
 * rÃ©sumÃ©. Every other tool skips a BOM silently.
 */
export const UTF8_BOM = "﻿";

/** The whole file, ready to send. */
export function csvDocument(rows: readonly (readonly unknown[])[]): string {
  return `${UTF8_BOM}${toCsv(rows)}\r\n`;
}

/**
 * A filename a download folder can live with: no spaces, no punctuation a
 * shell or a Content-Disposition header would have to escape.
 */
export function csvFilename(prefix: string, date: Date = new Date()): string {
  const stamp = date.toISOString().slice(0, 10);

  return `${prefix.replace(/[^a-z0-9-]/gi, "-").toLowerCase()}-${stamp}.csv`;
}
