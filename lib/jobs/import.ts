import "server-only";

import { MIN_DESCRIPTION_CHARS_TO_KEEP, MIN_DESCRIPTION_CHARS_TO_TRUST } from "./constants";
import { fetchJobPage } from "./fetch";
import { htmlToMainText } from "./html";
import { extractWithModel } from "./llm";
import { readPosting } from "./posting";
import { sourceFromUrl } from "./source";
import type { JobDraft, JobDraftField, JobImportResult } from "./types";

/**
 * One job link in, one prefilled draft out.
 *
 * The order is the whole design. Fetch once, read the page deterministically,
 * and only then — if anything is still missing and the deployment has
 * enabled it — ask a model about the gaps. A page with schema.org JSON-LD,
 * which is most of the market, finishes in step two and costs nothing.
 *
 * Nothing here throws. A draft with only a URL on it is still a better
 * starting point than the blank form, so the only outcomes are "a draft" and
 * "a reason the page could not be read at all".
 */

/** Fields the deterministic pass left empty and a model could fill. */
function gaps(found: ReturnType<typeof readPosting>): JobDraftField[] {
  const missing: JobDraftField[] = [];

  if (!found.company) missing.push("company");
  if (!found.role) missing.push("role");
  if (!found.location) missing.push("location");
  if (found.salary.min === undefined && found.salary.max === undefined) missing.push("salary");

  /*
   * A description counts as missing when the page text pass did not find
   * enough of one to be sure it read the posting rather than the furniture
   * around it. This is the gate for asking the model, so it is the
   * optimistic threshold: better to ask and be told nothing is there.
   */
  if (
    !found.confident.includes("jobDescription") &&
    (found.jobDescription?.length ?? 0) < MIN_DESCRIPTION_CHARS_TO_TRUST
  ) {
    missing.push("jobDescription");
  }

  return missing;
}

export async function importJobFromUrl(rawUrl: string): Promise<JobImportResult> {
  const fetched = await fetchJobPage(rawUrl);

  if (!fetched.ok) {
    return { ok: false, reason: fetched.reason };
  }

  const { url, html } = fetched.page;
  const found = readPosting({ html });

  const missing = gaps(found);

  let company = found.company;
  let role = found.role;
  let location = found.location;
  let salary = found.salary;
  let jobDescription = found.jobDescription;
  let usedModel = false;

  if (missing.length > 0) {
    /*
     * The model is given the page's main text rather than its HTML: it is
     * the same text the deterministic pass read, it is a third the size, and
     * tags are not what is missing.
     */
    const pageText = htmlToMainText(html);

    const result =
      pageText.length > 0 ? await extractWithModel({ url, pageText, found }) : { ok: false as const };

    if (result.ok) {
      usedModel = true;

      /*
       * Gaps only. A value the publisher stated in a typed field is never
       * replaced by one a model read out of prose, and the prompt says so
       * too — but the prompt is advice and this is the enforcement.
       */
      company ??= result.extraction.company;
      role ??= result.extraction.role;
      location ??= result.extraction.location;

      if (salary.min === undefined && salary.max === undefined) {
        salary = {
          min: result.extraction.salaryMin,
          max: result.extraction.salaryMax,
          currency: result.extraction.salaryCurrency,
        };
      }

      if (missing.includes("jobDescription") && result.extraction.jobDescription) {
        jobDescription = result.extraction.jobDescription;
      }
    }
  }

  const keep =
    jobDescription !== undefined && jobDescription.length >= MIN_DESCRIPTION_CHARS_TO_KEEP;

  /*
   * Was that page a job posting at all? Two ways to say yes: the publisher
   * marked it up as one, or we read enough text off it that it could not be
   * anything else. A page title and a paragraph is neither — importing
   * `example.com` as a job called "Example Domain" would be worse than
   * telling the user they pasted the wrong link.
   */
  const isPosting =
    found.confident.length > 0 ||
    (jobDescription !== undefined && jobDescription.length >= MIN_DESCRIPTION_CHARS_TO_TRUST);

  if (!isPosting) {
    return { ok: false, reason: "not-a-posting" };
  }

  const confident = new Set<JobDraftField>(found.confident);

  const draft: JobDraft = {
    jobUrl: url,
    company,
    role,
    location,
    salaryMin: salary.min,
    salaryMax: salary.max,
    salaryCurrency:
      salary.min === undefined && salary.max === undefined ? undefined : salary.currency,
    source: sourceFromUrl(url),
    jobDescription: keep ? jobDescription : undefined,
    confident: [...confident],
    usedModel,
  };

  return { ok: true, draft };
}
