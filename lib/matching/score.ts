import { extractSkills, skillCategory, skillLabel, skillWeight } from "@/lib/skills";

import {
  EMPHASIS_MULTIPLIER,
  MAX_REPETITION_FACTOR,
  REPETITION_COEFFICIENT,
  SCORE_WEIGHTS,
} from "./constants";
import { emphasisBySkill } from "./emphasis";
import { buildSuggestions } from "./suggestions";
import { similarity } from "./tfidf";
import type { MatchBreakdown, MatchComputation, SkillFinding, UnusedSkill } from "./types";

/**
 * The deterministic scoring engine.
 *
 * Same two texts in, same number out, every time, with no network call and
 * no model. That is the point: a score you cannot reproduce is a score you
 * cannot argue with, and a job search is stressful enough without an oracle.
 *
 *   score = 70% × weighted skill overlap + 30% × TF-IDF cosine
 *
 * The weighted part is where the judgement lives. A job's demand for a skill
 * is not one bit; it is the product of three things:
 *
 *   intrinsic   — how much knowing it tells you (`kubernetes` ≫ `communication`)
 *   repetition  — how often this job names it, sublinear and capped
 *   emphasis    — whether this job calls it required, optional, or neither
 *
 * Multiplying rather than adding means a skill has to clear every bar: a
 * low-information skill mentioned once in passing stays cheap, and a
 * specific skill named three times under "Requirements" gets expensive. The
 * denominator is the total demand of everything the job asked for, so the
 * skill half answers exactly one question — what share of what this job
 * wants does this resume actually show?
 *
 * ## On the practical ceiling
 *
 * 100 is not reachable by a real pair of documents, and the UI must not
 * imply it is. Perfect skill coverage gives 70. The remaining 30 is scaled
 * by a cosine that tops out near 0.5 for genuinely well-matched text, so a
 * strong match lands in the 70s and an excellent one in the low 80s. This is
 * a property of the formula the product asked for, not a bug: see the long
 * note in `tfidf.ts` for why the similarity component behaves this way.
 */

/**
 * How much repetition raises demand: `1 + 0.5 ln(n)`, capped at 2.
 *
 * The first mention establishes the skill; later ones establish that the job
 * is about it. Diminishing returns, because the difference between one and
 * two mentions is real and the difference between eight and nine is noise.
 */
export function repetitionFactor(mentions: number): number {
  if (mentions <= 1) {
    return 1;
  }

  return Math.min(MAX_REPETITION_FACTOR, 1 + REPETITION_COEFFICIENT * Math.log(mentions));
}

export type ScoreInput = {
  jobDescription: string;
  resumeText: string;
};

/**
 * Score a resume against a job description.
 *
 * Pure: no IO, no clock, no randomness. Everything it needs is in its two
 * arguments and the taxonomy, which is why it can be tested exhaustively and
 * why two users pasting the same job get the same answer.
 */
export function scoreMatch({ jobDescription, resumeText }: ScoreInput): MatchComputation {
  const jobSkills = extractSkills(jobDescription);
  const resumeSkills = extractSkills(resumeText);
  const emphasis = emphasisBySkill(jobDescription);

  const findings: SkillFinding[] = [];
  let earned = 0;
  let available = 0;

  for (const [id, jobMentions] of jobSkills) {
    const intrinsic = skillWeight(id);
    const repetition = repetitionFactor(jobMentions);
    // A skill the line-level pass missed is neutral, not absent. See
    // `emphasisBySkill` for why the two passes can legitimately disagree.
    const tone = emphasis.get(id) ?? "neutral";
    const emphasisMultiplier = EMPHASIS_MULTIPLIER[tone];
    const weight = intrinsic * repetition * emphasisMultiplier;

    const resumeMentions = resumeSkills.get(id) ?? 0;
    const matched = resumeMentions > 0;

    available += weight;

    if (matched) {
      earned += weight;
    }

    findings.push({
      id,
      label: skillLabel(id),
      category: skillCategory(id) ?? "practice",
      jobMentions,
      resumeMentions,
      emphasis: tone,
      weight,
      matched,
      factors: { intrinsic, repetition, emphasis: emphasisMultiplier },
    });
  }

  // Heaviest demand first, then alphabetical, so the order never depends on
  // Map insertion and two identical inputs always render identically.
  findings.sort(
    (left, right) => right.weight - left.weight || left.label.localeCompare(right.label),
  );

  const unusedSkills: UnusedSkill[] = [...resumeSkills]
    .filter(([id]) => !jobSkills.has(id))
    .map(([id, mentions]) => ({
      id,
      label: skillLabel(id),
      category: skillCategory(id) ?? "practice",
      mentions,
    }))
    .sort((left, right) => right.mentions - left.mentions || left.label.localeCompare(right.label));

  const similarityResult = similarity(jobDescription, resumeText);

  /*
   * The job description named nothing the taxonomy recognises.
   *
   * This happens with genuinely non-technical roles and with ads written
   * entirely in prose. Scoring the skill half as 0/0 would hand everyone a
   * 0% skill overlap and cap the score at 30, which would be a lie about the
   * resume rather than a fact about the ad. Instead the weight shifts wholly
   * to similarity and the breakdown says so, so the UI can explain itself.
   */
  const skillsUnavailable = available === 0;
  const skillScore = skillsUnavailable ? null : earned / available;

  const weights = skillsUnavailable
    ? { skill: 0, similarity: 1 }
    : { skill: SCORE_WEIGHTS.skill, similarity: SCORE_WEIGHTS.similarity };

  const combined =
    (skillScore ?? 0) * weights.skill + similarityResult.score * weights.similarity;

  const matchedSkills = findings.filter((finding) => finding.matched).map((finding) => finding.id);
  const missingSkills = findings.filter((finding) => !finding.matched).map((finding) => finding.id);

  const breakdown: MatchBreakdown = {
    skills: findings,
    unusedSkills,
    skill: {
      earned,
      available,
      score: skillScore,
      matchedCount: matchedSkills.length,
      missingCount: missingSkills.length,
    },
    similarity: {
      score: similarityResult.score,
      sharedTerms: similarityResult.sharedTerms,
      jobTermCount: similarityResult.jobTermCount,
      resumeTermCount: similarityResult.resumeTermCount,
      sharedTermCount: similarityResult.sharedTermCount,
    },
    weights,
    skillsUnavailable,
  };

  return {
    // Clamped as well as rounded: a float a hair over 1 must not print 101.
    score: Math.max(0, Math.min(100, Math.round(combined * 100))),
    skillScore: skillScore ?? 0,
    similarityScore: similarityResult.score,
    matchedSkills,
    missingSkills,
    suggestions: buildSuggestions(breakdown),
    breakdown,
  };
}
