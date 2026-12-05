import { MAX_JOB_DESCRIPTION_CHARS } from "@/lib/matching/constants";

import { extractJsonLd, extractMeta, htmlToMainText, htmlToText, tidyText } from "./html";
import { salaryFromJsonLd, salaryFromText, type SalaryRange } from "./salary";
import type { JobDraftField } from "./types";

/**
 * Reading a posting without a model.
 *
 * This is the pass that does the real work, and it is deliberately the one
 * that runs first and always. Most of the market publishes schema.org
 * `JobPosting` JSON-LD — every Greenhouse, Lever, Workday and Ashby page,
 * and most company careers pages, because Google requires it to appear in
 * job search results. When it is there, the title, the employer, the
 * location and the pay are *stated* rather than inferred, and no model can
 * improve on a publisher's own typed field.
 *
 * The model pass that follows exists only to fill what this leaves empty.
 * That ordering is the same bargain the matcher makes: rules first,
 * deterministic and free, with a model as an optional improvement on the
 * leftovers.
 *
 * Pure. The fetching lives in `fetch.ts`.
 */

export type ReadPosting = {
  company?: string;
  role?: string;
  location?: string;
  salary: SalaryRange;
  jobDescription?: string;
  /** Fields that came from JSON-LD, meaning the publisher stated them. */
  confident: JobDraftField[];
};

function text(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const cleaned = tidyText(value);

  return cleaned.length > 0 ? cleaned : undefined;
}

/** `@type` may be a string or an array, and may carry a schema.org prefix. */
function hasType(value: unknown, wanted: string): boolean {
  const types = (value as { "@type"?: unknown } | null)?.["@type"];
  const list = Array.isArray(types) ? types : [types];

  return list.some(
    (item) => typeof item === "string" && item.replace(/^.*\//, "").toLowerCase() === wanted,
  );
}

/** The first `JobPosting` block on the page, if the publisher provided one. */
export function findJobPosting(blocks: readonly unknown[]): Record<string, unknown> | null {
  for (const block of blocks) {
    if (hasType(block, "jobposting")) {
      return block as Record<string, unknown>;
    }
  }

  return null;
}

/**
 * A place name from schema.org, which nests it three deep and sometimes
 * gives several.
 *
 * Joined locality, region, country in that order and deduplicated, because
 * "Bengaluru, Karnataka, IN" is what a person would write and
 * "Bengaluru, Bengaluru, Karnataka" is what naive concatenation produces.
 */
function readLocation(posting: Record<string, unknown>): string | undefined {
  const remote =
    text(posting.jobLocationType)?.toUpperCase() === "TELECOMMUTE" ||
    hasType(posting.jobLocationType, "telecommute");

  const places = Array.isArray(posting.jobLocation) ? posting.jobLocation : [posting.jobLocation];

  const named = places
    .map((place) => {
      const address = (place as { address?: unknown } | null)?.address;

      if (typeof address === "string") {
        return text(address);
      }

      const parts = address as Record<string, unknown> | null | undefined;

      if (!parts) {
        return undefined;
      }

      const pieces = [
        text(parts.addressLocality),
        text(parts.addressRegion),
        typeof parts.addressCountry === "string"
          ? text(parts.addressCountry)
          : text((parts.addressCountry as { name?: unknown } | null)?.name),
      ].filter((piece): piece is string => Boolean(piece));

      const unique = pieces.filter(
        (piece, index) =>
          !pieces.some((other, otherIndex) => otherIndex < index && other.toLowerCase() === piece.toLowerCase()),
      );

      return unique.length > 0 ? unique.join(", ") : undefined;
    })
    .filter((place): place is string => Boolean(place));

  if (named.length === 0) {
    return remote ? "Remote" : undefined;
  }

  // Both facts matter to someone deciding whether to apply.
  const joined = named.slice(0, 2).join(" / ");

  return remote ? `Remote — ${joined}` : joined;
}

/**
 * Pull the role and the employer out of a page title.
 *
 * Titles are the fallback when a page publishes no structured data, which is
 * most of the long tail — and, as it turns out, Greenhouse's own job-boards
 * domain. Three rules, each from a real title that the obvious version got
 * wrong:
 *
 *   1. Strip the board's own prefix. Greenhouse serves "Job Application for
 *      Software Engineer at Figma"; the role is not "Job Application for
 *      Software Engineer".
 *   2. Split on the *last* " at ", not the first separator. The naive
 *      version read "Software Engineer - Full Stack at Figma" as a role of
 *      "Software Engineer" at a company called "Full Stack".
 *   3. Failing that, split on the last dash or pipe, so "[2027] Software
 *      Engineer, Early Career | Roblox" keeps its bracketed prefix on the
 *      role and finds the employer on the right.
 */
export function splitPageTitle(title: string): { role?: string; company?: string } {
  const cleaned = title
    .replace(/^\s*(?:job application for|apply (?:for|to)|careers?\s*[-–—|:]|jobs?\s*[-–—|:])\s*/i, "")
    .replace(/\s*[-–—|]\s*(?:job|jobs|careers?|hiring|apply now|job application)\s*$/i, "")
    .trim();

  const atMatch = /^(.{2,120})\s+(?:at|@)\s+(.{2,80})$/i.exec(cleaned);

  if (atMatch) {
    return { role: tidyText(atMatch[1]), company: tidyText(atMatch[2]) };
  }

  // The last separator, so a role that contains one keeps it.
  const lastSeparator = Math.max(
    cleaned.lastIndexOf(" | "),
    cleaned.lastIndexOf(" - "),
    cleaned.lastIndexOf(" – "),
    cleaned.lastIndexOf(" — "),
    cleaned.lastIndexOf(" · "),
  );

  if (lastSeparator > 1) {
    const role = tidyText(cleaned.slice(0, lastSeparator));
    const company = tidyText(cleaned.slice(lastSeparator + 3));

    if (role.length >= 2 && company.length >= 2) {
      return { role, company };
    }
  }

  return cleaned.length >= 2 ? { role: tidyText(cleaned) } : {};
}

/** Clip the description to the matcher's own ceiling, on a sentence if possible. */
function clip(value: string): string {
  if (value.length <= MAX_JOB_DESCRIPTION_CHARS) {
    return value;
  }

  const head = value.slice(0, MAX_JOB_DESCRIPTION_CHARS);
  const lastBreak = Math.max(head.lastIndexOf("\n"), head.lastIndexOf(". "));

  // Only honour a break in the last fifth, or a tidy cut would throw away
  // most of the posting.
  return lastBreak > MAX_JOB_DESCRIPTION_CHARS * 0.8 ? head.slice(0, lastBreak) : head;
}

export function readPosting({ html }: { html: string }): ReadPosting {
  const blocks = extractJsonLd(html);
  const posting = findJobPosting(blocks);
  const meta = extractMeta(html);
  const confident: JobDraftField[] = [];

  let company: string | undefined;
  let role: string | undefined;
  let location: string | undefined;
  let salary: SalaryRange = {};
  let jobDescription: string | undefined;

  if (posting) {
    role = text(posting.title);

    const org = posting.hiringOrganization;
    company =
      typeof org === "string"
        ? text(org)
        : text((org as { name?: unknown } | null)?.name) ??
          text((org as { legalName?: unknown } | null)?.legalName);

    location = readLocation(posting);
    salary = salaryFromJsonLd(posting.baseSalary ?? posting.estimatedSalary);

    /*
     * `description` is HTML inside a JSON string — the spec says so, and
     * publishers comply. Running it through the same text extraction as the
     * page means a posting whose body is one long `<ul>` arrives as bullets
     * rather than as a run-on sentence.
     */
    const described = text(posting.description);
    const asText = described ? htmlToText(described) : undefined;

    if (asText && asText.length > 0) {
      jobDescription = asText;
      confident.push("jobDescription");
    }

    if (role) confident.push("role");
    if (company) confident.push("company");
    if (location) confident.push("location");
    if (salary.min !== undefined || salary.max !== undefined) confident.push("salary");
  }

  /*
   * Fallbacks, each only filling a hole. An Organization block is a decent
   * employer guess on a careers page with no JobPosting; og:site_name is a
   * worse one, because on a board it names the board.
   */
  if (!company) {
    const organisation = blocks.find((block) => hasType(block, "organization"));
    company = text((organisation as { name?: unknown } | null)?.name);
  }

  /*
   * `<title>` is read in preference to `og:title`, which sounds backwards
   * and is not. An og:title is often the bare role — good on its own, and
   * useless for the employer — while `<title>` reliably carries both. So the
   * split runs on `<title>`, and og:title is only a fallback for the role.
   */
  const fromTitle = splitPageTitle(meta.get("title") ?? "");
  const fromOgTitle = splitPageTitle(
    meta.get("og:title") ?? meta.get("twitter:title") ?? "",
  );

  role ??= fromTitle.role ?? fromOgTitle.role;
  company ??= fromTitle.company ?? fromOgTitle.company ?? text(meta.get("og:site_name"));

  if (!jobDescription) {
    const body = htmlToMainText(html);
    const described = text(meta.get("og:description") ?? meta.get("description"));

    // The page body beats the meta description whenever there is a real one:
    // og:description is a 160-character teaser and cannot be matched against.
    jobDescription = body.length >= 200 ? body : (described ?? (body.length > 0 ? body : undefined));
  }

  if (salary.min === undefined && salary.max === undefined && jobDescription) {
    salary = salaryFromText(jobDescription);
  }

  return {
    company,
    role,
    location,
    salary,
    jobDescription: jobDescription ? clip(jobDescription) : undefined,
    confident,
  };
}
