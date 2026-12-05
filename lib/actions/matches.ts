"use server";

import { refresh } from "next/cache";

import { failure, invalid, notFound, success, type ActionResult } from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { parseBreakdown } from "@/lib/data/matches";
import { prisma } from "@/lib/db";
import { isLlmSuggestionsConfigured } from "@/lib/env";
import { LLM_FAILURE_MESSAGES, generateLlmSuggestions } from "@/lib/matching/llm";
import { scoreMatch } from "@/lib/matching/score";
import { buildSuggestions } from "@/lib/matching/suggestions";
import { runMatchSchema } from "@/lib/validations/match";

/**
 * Running a match.
 *
 * Why this is a server action and not a REST route: every other mutation in
 * HireTrack is one, the caller is a form in the user's own session rather
 * than a third party, and a route would mean hand-rolling the session read,
 * the JSON contract and the error shape that `ActionResult` already defines.
 * The two genuine HTTP endpoints in this app — the cron digest and the
 * health check — exist because something outside the browser calls them.
 * Nothing outside the browser calls this.
 *
 * The authorization rules are the ones that hold everywhere else:
 *
 *   - `userId` comes from the verified session, never from the submitted form
 *   - the application is fetched with `userId` in the WHERE clause
 *   - the resume is fetched with `userId` in the WHERE clause, separately,
 *     so pairing someone else's resume with your own application fails
 *   - a borrowed id for either one is answered with the same "no longer
 *     exists" message a genuinely missing id gets
 *
 * And the rule from Phase 2 still holds: resume text is never logged.
 */
export async function runMatchAction(input: unknown): Promise<
  ActionResult<{ matchId: string; score: number }>
> {
  const user = await requireUser();
  const parsed = runMatchSchema.safeParse(input);

  if (!parsed.success) {
    return invalid(parsed.error.issues);
  }

  const { applicationId, resumeVersionId, jobDescription } = parsed.data;

  /*
   * Two scoped reads rather than one join. The resume and the application are
   * independent records that happen to belong to the same person, and
   * checking each against the session is clearer than a nested where-clause
   * that has to be read twice to confirm it covers both.
   */
  const [application, resume] = await Promise.all([
    prisma.application.findFirst({
      where: { id: applicationId, userId: user.id },
      select: { id: true },
    }),
    prisma.resumeVersion.findFirst({
      where: { id: resumeVersionId, userId: user.id },
      select: { id: true, name: true, text: true },
    }),
  ]);

  if (!application || !resume) {
    return notFound();
  }

  const computed = scoreMatch({
    jobDescription,
    resumeText: resume.text,
  });

  try {
    /*
     * Write the result and repoint the application at it in one transaction.
     * Two statements, because `latestMatchResultId` needs the id the first
     * one generates — and if the second failed on its own the application
     * would keep pointing at a stale run while a newer one sat unreferenced.
     */
    const match = await prisma.$transaction(async (tx) => {
      const created = await tx.matchResult.create({
        data: {
          applicationId: application.id,
          resumeVersionId: resume.id,
          resumeName: resume.name,
          score: computed.score,
          skillScore: computed.skillScore,
          similarityScore: computed.similarityScore,
          matchedSkills: computed.matchedSkills,
          missingSkills: computed.missingSkills,
          suggestions: computed.suggestions,
          suggestionsSource: "RULES",
          breakdown: computed.breakdown,
          jobDescription,
        },
        select: { id: true, score: true },
      });

      await tx.application.update({
        where: { id: application.id },
        data: { latestMatchResultId: created.id },
      });

      return created;
    });

    refresh();

    return success({ matchId: match.id, score: match.score });
  } catch (error) {
    // Codes and ids only. Never the job description, never the resume.
    console.error("match.run failed", {
      userId: user.id,
      applicationId: application.id,
      error: error instanceof Error ? error.name : "unknown",
    });

    return failure("The match could not be saved. Try again.");
  }
}

/**
 * Delete one stored result.
 *
 * `deleteMany` with the owner in the WHERE clause, so a borrowed id deletes
 * nothing and reports it. Clearing `latestMatchResultId` is handled by the
 * schema's `onDelete: SetNull`, so the application does not end up pointing
 * at a row that is gone.
 */
export async function deleteMatchAction(matchId: string): Promise<ActionResult> {
  const user = await requireUser();

  if (typeof matchId !== "string" || matchId.length === 0) {
    return notFound();
  }

  const { count } = await prisma.matchResult.deleteMany({
    where: { id: matchId, application: { userId: user.id } },
  });

  if (count === 0) {
    return notFound();
  }

  refresh();

  return success(null);
}

/**
 * Rewrite one result's advice with a model.
 *
 * Phase 6, and the only action in HireTrack that talks to a third party. The
 * shape is deliberate:
 *
 *   - It is a separate action, not part of `runMatchAction`. Scoring is
 *     instant and offline; a model call takes seconds and can fail. Folding
 *     the two together would make the fast path slow and let a dropped
 *     connection cost the user their score.
 *   - It never touches `score`, `skillScore`, `similarityScore` or
 *     `breakdown`. Only `suggestions` and `suggestionsSource` change, so the
 *     arithmetic on the page stays the arithmetic the engine produced.
 *   - On any failure the row is left exactly as it was, still holding its
 *     rule-based advice, and the reason is returned as a sentence.
 *
 * Ownership is checked the usual way: the result is fetched with
 * `application: { userId }`, and the resume with `userId`, so neither a
 * borrowed match id nor a borrowed resume reaches the model.
 */
export async function enhanceSuggestionsAction(
  matchId: unknown,
): Promise<ActionResult<{ suggestions: string[] }>> {
  const user = await requireUser();

  if (typeof matchId !== "string" || matchId.length === 0) {
    return notFound();
  }

  if (!isLlmSuggestionsConfigured) {
    return failure(LLM_FAILURE_MESSAGES.disabled);
  }

  const match = await prisma.matchResult.findFirst({
    where: { id: matchId, application: { userId: user.id } },
    select: {
      id: true,
      score: true,
      breakdown: true,
      jobDescription: true,
      resumeVersionId: true,
    },
  });

  if (!match) {
    return notFound();
  }

  const breakdown = parseBreakdown(match.breakdown);

  if (!breakdown) {
    return failure(
      "This result was saved by an older version of the matcher, so there are no findings to work from. Run the match again first.",
    );
  }

  /*
   * The resume text is not stored on the result — only its name is, so that
   * a deleted resume does not take its scores with it. That is the right
   * trade for the score and the wrong one here: advice that quotes the
   * resume needs the resume.
   */
  const resume =
    match.resumeVersionId === null
      ? null
      : await prisma.resumeVersion.findFirst({
          where: { id: match.resumeVersionId, userId: user.id },
          select: { text: true },
        });

  if (!resume) {
    return failure(
      "The resume this was scored against has been deleted, so there is nothing to quote. Run the match again with a current resume.",
    );
  }

  const result = await generateLlmSuggestions({
    jobDescription: match.jobDescription,
    resumeText: resume.text,
    breakdown,
    score: match.score,
    ruleSuggestions: buildSuggestions(breakdown),
  });

  if (!result.ok) {
    return failure(LLM_FAILURE_MESSAGES[result.failure]);
  }

  try {
    await prisma.matchResult.update({
      where: { id: match.id },
      data: { suggestions: result.suggestions, suggestionsSource: "LLM" },
    });
  } catch (error) {
    console.error("match.llm.save failed", {
      userId: user.id,
      matchId: match.id,
      error: error instanceof Error ? error.name : "unknown",
    });

    return failure("The suggestions could not be saved. Try again.");
  }

  refresh();

  return success({ suggestions: result.suggestions });
}
