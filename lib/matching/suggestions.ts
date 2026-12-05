import { CATEGORY_LABELS, type SkillCategory } from "@/lib/skills";

import { CATEGORY_GAP_THRESHOLD, MAX_SUGGESTIONS } from "./constants";
import type { MatchBreakdown, SkillFinding } from "./types";

/**
 * Advice, derived from the breakdown by rule.
 *
 * No model is involved. Phase 6 may add an optional LLM pass behind an env
 * flag, but these rules are what ships by default, and they have a property
 * a model does not: every sentence here is a restatement of a number the
 * user can already see. If the advice says the job names Terraform four
 * times, the breakdown says four, and the job description says four.
 *
 * The rules are ordered by how much acting on them would change the score,
 * strongest first, and the list is cut to five. Writing more than five would
 * be padding — the tail of any such list is always "and these other eleven
 * things", which is not advice.
 */

/** "Docker, Kubernetes and Terraform" — an Oxford-comma-free English list. */
function toSentenceList(items: string[]): string {
  if (items.length === 0) {
    return "";
  }

  if (items.length === 1) {
    return items[0];
  }

  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** How many times, written the way a person would say it. */
function timesPhrase(count: number): string {
  if (count === 1) {
    return "once";
  }

  if (count === 2) {
    return "twice";
  }

  return `${count} times`;
}

/**
 * The required skills that are missing, heaviest first.
 *
 * These are the ones costing the most score, so they lead.
 */
function missingRequired(skills: SkillFinding[]): SkillFinding[] {
  return skills.filter((skill) => !skill.matched && skill.emphasis === "required");
}

function missingOther(skills: SkillFinding[]): SkillFinding[] {
  return skills.filter((skill) => !skill.matched && skill.emphasis !== "required");
}

/** Categories the job leans on where the resume shows nothing at all. */
function categoryGaps(skills: SkillFinding[]): SkillCategory[] {
  const asked = new Map<SkillCategory, { total: number; matched: number }>();

  for (const skill of skills) {
    const entry = asked.get(skill.category) ?? { total: 0, matched: 0 };

    entry.total += 1;

    if (skill.matched) {
      entry.matched += 1;
    }

    asked.set(skill.category, entry);
  }

  return [...asked]
    .filter(([, entry]) => entry.total >= CATEGORY_GAP_THRESHOLD && entry.matched === 0)
    .map(([category]) => category)
    .sort();
}

/**
 * Build the suggestion list from the breakdown.
 *
 * Deterministic in both content and order: the same breakdown always yields
 * the same five sentences, which matters because these are stored on the row
 * and must not change when the page is reloaded.
 */
export function buildSuggestions(breakdown: MatchBreakdown): string[] {
  const suggestions: string[] = [];
  const { skills, skill, similarity, unusedSkills, skillsUnavailable } = breakdown;

  /*
   * The job description named nothing the taxonomy knows. Say that, rather
   * than inventing advice from a skill list that does not exist.
   */
  if (skillsUnavailable) {
    suggestions.push(
      "This job description does not name any specific tools or technologies, so the score rests entirely on shared wording. Mirror the phrases it does use — the responsibilities and the domain — in your own summary.",
    );
  }

  // 1. Missing requirements, heaviest first. The costliest gap leads.
  const required = missingRequired(skills);

  if (required.length > 0) {
    const top = required.slice(0, 3).map((item) => item.label);

    suggestions.push(
      required.length === 1
        ? `Add ${top[0]}. The job lists it as a requirement and your resume never names it.`
        : `Add ${toSentenceList(top)}. ${
            required.length > 3
              ? `They are ${required.length - 3 === 1 ? "three of" : "among"} the ${required.length} required skills`
              : `They are the ${required.length} required skills`
          } your resume never names.`,
    );
  }

  // 2. A skill the job hammers on and the resume does not have at all.
  const hammered = skills
    .filter((item) => !item.matched && item.jobMentions >= 3)
    .filter((item) => item.emphasis !== "required");

  if (hammered.length > 0) {
    const worst = hammered[0];

    suggestions.push(
      `The job mentions ${worst.label} ${timesPhrase(worst.jobMentions)}, which usually means it is central to the work. Nothing in your resume covers it.`,
    );
  }

  // 3. A whole area of the job the resume does not touch.
  const gaps = categoryGaps(skills);

  if (gaps.length > 0) {
    suggestions.push(
      `This role leans on ${toSentenceList(gaps.map((category) => CATEGORY_LABELS[category].toLowerCase()))} and your resume shows none of it. If you have the experience, it is not on the page.`,
    );
  }

  /*
   * 4. Skills you have but barely mention, that the job repeats.
   *
   * This is the cheapest win in the list: no new experience required, just
   * giving something you already did the space the job thinks it deserves.
   */
  const underplayed = skills
    .filter((item) => item.matched && item.jobMentions >= 2 && item.resumeMentions === 1)
    .slice(0, 3);

  if (underplayed.length > 0) {
    const labels = underplayed.map((item) => item.label);

    suggestions.push(
      `You mention ${toSentenceList(labels)} once each, but the job returns to ${underplayed.length === 1 ? "it" : "them"} repeatedly. Give ${underplayed.length === 1 ? "it" : "each"} a bullet with a result attached.`,
    );
  }

  // 5. Good skills, wrong words.
  if (skill.score !== null && skill.score >= 0.6 && similarity.score < 0.25) {
    suggestions.push(
      "Your skills line up but your wording does not. Reuse the job's own phrasing for the work you have done — screening software and humans both look for the words in the ad.",
    );
  }

  // 6. Nothing matched, and the resume is clearly about something else.
  if (skill.matchedCount === 0 && !skillsUnavailable && unusedSkills.length >= 5) {
    suggestions.push(
      `Your resume shows ${unusedSkills.length} skills, none of which this job asks for. This may simply be the wrong role to spend an application on.`,
    );
  }

  // 7. Near-misses worth a mention once the loud problems are dealt with.
  const other = missingOther(skills);

  if (other.length > 0 && suggestions.length < MAX_SUGGESTIONS) {
    const top = other.slice(0, 3).map((item) => item.label);

    suggestions.push(
      `Worth adding if you have them: ${toSentenceList(top)}. The job asks for ${other.length === 1 ? "it" : "these"} without making ${other.length === 1 ? "it" : "them"} a hard requirement.`,
    );
  }

  // 8. The reassuring case. Only reached when there is nothing to fix.
  if (suggestions.length === 0) {
    suggestions.push(
      "Your resume covers everything this job names. Spend your effort on the cover letter rather than the resume.",
    );
  }

  return suggestions.slice(0, MAX_SUGGESTIONS);
}
