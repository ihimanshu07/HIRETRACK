"use server";

import { failure, invalid, notFound, success, type ActionResult } from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { importJobFromUrl } from "@/lib/jobs/import";
import { JOB_IMPORT_MESSAGES, type JobDraftField } from "@/lib/jobs/types";
import { MIN_JOB_DESCRIPTION_CHARS } from "@/lib/matching/constants";
import { scoreMatch } from "@/lib/matching/score";
import type { SkillFinding } from "@/lib/matching/types";
import type { ApplicationFormInput } from "@/lib/validations/application";
import { importJobSchema } from "@/lib/validations/job-import";

/**
 * Importing a posting from its link.
 *
 * This is the only action in HireTrack that makes an outbound request to an
 * address a user chose, so it is worth being explicit about what it does and
 * does not do:
 *
 *   - It reads. Nothing is written to the database here. The action hands a
 *     prefilled draft back to the form, and the user still presses Save —
 *     which means a bad extraction costs them an edit, not a wrong card on
 *     their board, and a page they did not mean to fetch leaves no trace.
 *   - The session is required first, like every other action, so the fetcher
 *     is not an open proxy for anyone who can reach the deployment.
 *   - The URL is never logged. It is a page the user chose to look at, and a
 *     job hunt is private: a log of which postings someone read is exactly
 *     the kind of record this app should not keep. Failures record the reason
 *     code and nothing else.
 *   - Resume text is never logged either, which is the rule from Phase 2 and
 *     applies here because the optional preview reads a resume.
 *
 * The match preview is computed and thrown away rather than stored. A
 * MatchResult belongs to an application, and at this point there is no
 * application — the user is still deciding whether there should be one. When
 * they save, the form runs the real match and that one is recorded.
 */

export type ImportedJob = {
  /** Form-shaped, so the client can reset the form with it directly. */
  prefill: ApplicationFormInput;
  /** Which fields the publisher stated, as opposed to ones we inferred. */
  confident: readonly JobDraftField[];
  /** True when a model filled gaps the page's structured data left. */
  usedModel: boolean;
  /** Present only when a resume was chosen and the description is scoreable. */
  preview?: {
    resumeName: string;
    score: number;
    findings: SkillFinding[];
    matchedCount: number;
    missingCount: number;
  };
  /** A sentence about what could not be filled in, when anything could not. */
  notice?: string;
};

/** Everything the form expects, as the strings an HTML form submits. */
function toPrefill(draft: {
  jobUrl: string;
  company?: string;
  role?: string;
  location?: string;
  salaryMin?: number;
  salaryMax?: number;
  salaryCurrency?: string;
  source: ApplicationFormInput["source"];
  jobDescription?: string;
}): ApplicationFormInput {
  return {
    company: draft.company ?? "",
    role: draft.role ?? "",
    // Importing a link is how someone tracks a job they have not applied to
    // yet; a card that lands in Applied would be a claim about the user.
    status: "WISHLIST",
    source: draft.source,
    jobUrl: draft.jobUrl,
    location: draft.location ?? "",
    salaryMin: draft.salaryMin === undefined ? "" : String(draft.salaryMin),
    salaryMax: draft.salaryMax === undefined ? "" : String(draft.salaryMax),
    // The form's own default, so the currency select is never left blank.
    salaryCurrency: draft.salaryCurrency ?? "USD",
    resumeVersion: "",
    jobDescription: draft.jobDescription ?? "",
    notes: "",
    appliedAt: "",
  };
}

/** One sentence naming what the page did not give up. */
function buildNotice(missing: string[]): string | undefined {
  if (missing.length === 0) {
    return undefined;
  }

  const list =
    missing.length === 1
      ? missing[0]
      : `${missing.slice(0, -1).join(", ")} and ${missing[missing.length - 1]}`;

  return `The posting did not give up ${list} — fill that in yourself before saving.`;
}

export async function importJobAction(input: unknown): Promise<ActionResult<ImportedJob>> {
  const user = await requireUser();

  const parsed = importJobSchema.safeParse(input);

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const { url, resumeVersionId } = parsed.data;

  /*
   * The resume is read before the fetch, and scoped to the session like
   * everywhere else, so a borrowed id fails before any outbound request is
   * made rather than after.
   */
  const resume = resumeVersionId
    ? await prisma.resumeVersion.findFirst({
        where: { id: resumeVersionId, userId: user.id },
        select: { name: true, text: true },
      })
    : null;

  if (resumeVersionId && !resume) {
    return notFound();
  }

  let result: Awaited<ReturnType<typeof importJobFromUrl>>;

  try {
    result = await importJobFromUrl(url);
  } catch (error) {
    // Reason codes only. Never the URL, never the page.
    console.error("jobs.import failed", {
      error: error instanceof Error ? error.name : "unknown",
    });

    return failure(JOB_IMPORT_MESSAGES.unreachable);
  }

  if (!result.ok) {
    return failure(JOB_IMPORT_MESSAGES[result.reason]);
  }

  const { draft } = result;

  const missing: string[] = [];

  if (!draft.company) missing.push("the company");
  if (!draft.role) missing.push("the job title");
  if (!draft.location) missing.push("the location");
  if (!draft.jobDescription) missing.push("the description");

  const imported: ImportedJob = {
    prefill: toPrefill(draft),
    confident: draft.confident,
    usedModel: draft.usedModel,
    notice: buildNotice(missing),
  };

  /*
   * The preview is a bonus on top of a successful import, so anything that
   * stops it being computed leaves the import intact. A description too
   * short for the matcher is the common case: the user can paste more in and
   * score it properly from the application itself.
   */
  if (resume && draft.jobDescription && draft.jobDescription.length >= MIN_JOB_DESCRIPTION_CHARS) {
    const computed = scoreMatch({
      jobDescription: draft.jobDescription,
      resumeText: resume.text,
    });

    imported.preview = {
      resumeName: resume.name,
      score: computed.score,
      findings: computed.breakdown.skills,
      matchedCount: computed.matchedSkills.length,
      missingCount: computed.missingSkills.length,
    };
  }

  return success(imported);
}
