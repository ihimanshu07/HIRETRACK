import type { ApplicationSource } from "@/generated/prisma/enums";

/**
 * What a job link yields, and how the attempt can fail.
 *
 * Every field on the draft is optional except the URL itself. A posting that
 * gives up only its title is still a useful import — the form is prefilled
 * with what was found and the user types the rest, which is strictly better
 * than the blank form they would otherwise have faced.
 */
export type JobDraft = {
  /** The normalised URL actually fetched, after any redirects. */
  jobUrl: string;
  company?: string;
  role?: string;
  location?: string;
  salaryMin?: number;
  salaryMax?: number;
  /** Three-letter code, uppercase. Only set when a figure was found. */
  salaryCurrency?: string;
  /** Guessed from the host, never from the page's own claims. */
  source: ApplicationSource;
  /** Plain text, capped. Empty when the page yielded nothing readable. */
  jobDescription?: string;
  /** Which fields came from somewhere structured rather than a guess. */
  confident: readonly JobDraftField[];
  /** True when a model filled gaps the deterministic passes left. */
  usedModel: boolean;
};

export type JobDraftField =
  | "company"
  | "role"
  | "location"
  | "salary"
  | "jobDescription";

/**
 * Why an import produced nothing.
 *
 * Each is a distinct thing the user can act on, which is the test for
 * whether a reason deserves its own name: "blocked" means fix the URL,
 * "unreachable" means try again, "not-a-posting" means paste the text.
 */
export type JobImportFailure =
  | "invalid-url"
  | "blocked"
  | "unreachable"
  | "http-error"
  | "too-large"
  | "not-html"
  | "not-a-posting";

export type JobImportResult =
  | { ok: true; draft: JobDraft }
  | { ok: false; reason: JobImportFailure };

/**
 * What to tell the user for each failure.
 *
 * Phrased so that the next action is obvious, and never blaming them for a
 * site that simply does not allow robots — which is most of the big boards,
 * and not something they can do anything about except paste.
 */
export const JOB_IMPORT_MESSAGES: Record<JobImportFailure, string> = {
  "invalid-url": "That does not look like a web address. Paste the full link to the posting.",
  blocked:
    "That address cannot be fetched. Paste a public http or https link to the posting.",
  unreachable:
    "The page could not be reached. Check the link, or paste the description in by hand.",
  "http-error":
    "The site refused the request — many job boards block automated readers. Open the posting and paste the description in instead.",
  "too-large": "That page is too large to read. Paste the description in by hand.",
  "not-html": "That link is not a web page. Paste the link to the posting itself.",
  "not-a-posting":
    "No job description could be read from that page. Paste the description in by hand.",
};
