import type { SkillCategory } from "@/lib/skills";

import type { Emphasis } from "./emphasis";
import type { SharedTerm } from "./tfidf";

/**
 * The shapes the engine produces.
 *
 * Everything here is plain JSON — no Maps, no Dates, no class instances —
 * because `breakdown` is written to a Prisma `Json` column and read back by a
 * Client Component. A type that cannot survive `JSON.parse(JSON.stringify(x))`
 * would be a bug waiting for the first user to reload a match.
 */

/** One skill the job asked for, and what happened to it. */
export type SkillFinding = {
  id: string;
  label: string;
  category: SkillCategory;
  /** Times the job description names it. */
  jobMentions: number;
  /** Times the resume names it. Zero when missing. */
  resumeMentions: number;
  emphasis: Emphasis;
  /** The demand weight this skill carried, after every multiplier. */
  weight: number;
  matched: boolean;
  /** The multipliers that produced `weight`, so the UI can show its working. */
  factors: {
    /** The skill's intrinsic informativeness, from the taxonomy. */
    intrinsic: number;
    /** Raised by the job repeating the skill. */
    repetition: number;
    /** Raised or lowered by the section the skill sits in. */
    emphasis: number;
  };
};

/** A skill the resume shows that the job never asked for. */
export type UnusedSkill = {
  id: string;
  label: string;
  category: SkillCategory;
  mentions: number;
};

/**
 * Everything needed to reconstruct the score by hand.
 *
 * This is the answer to "show how the score was calculated". A reader with
 * this object and a calculator can arrive at the same headline number, which
 * is the only definition of explainable that means anything.
 */
export type MatchBreakdown = {
  /** Every skill the job asked for, heaviest demand first. */
  skills: SkillFinding[];
  /** What the resume brings that this job did not ask about. */
  unusedSkills: UnusedSkill[];
  skill: {
    /** Summed demand weight of the matched skills. */
    earned: number;
    /** Summed demand weight of every skill the job asked for. */
    available: number;
    /** `earned / available`, or null when the job named no known skill. */
    score: number | null;
    matchedCount: number;
    missingCount: number;
  };
  similarity: {
    score: number;
    sharedTerms: SharedTerm[];
    jobTermCount: number;
    resumeTermCount: number;
    sharedTermCount: number;
  };
  /** The split actually applied, which differs when there are no skills. */
  weights: {
    skill: number;
    similarity: number;
  };
  /**
   * Set when the job description names no skill the taxonomy knows, so the
   * score came from similarity alone. The UI says so rather than implying a
   * skill overlap of zero.
   */
  skillsUnavailable: boolean;
};

/** What the engine returns, mapped one-to-one onto the `MatchResult` row. */
export type MatchComputation = {
  /** 0–100, rounded. The headline. */
  score: number;
  /** 0–1. Null becomes 0 on the row; `breakdown.skillsUnavailable` is the flag. */
  skillScore: number;
  /** 0–1. */
  similarityScore: number;
  /** Canonical skill ids, heaviest demand first. */
  matchedSkills: string[];
  missingSkills: string[];
  /** At most five, most useful first. */
  suggestions: string[];
  breakdown: MatchBreakdown;
};
