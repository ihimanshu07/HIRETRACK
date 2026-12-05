import { extractSkillIds } from "@/lib/skills";

/**
 * How insistently a job description asks for each skill.
 *
 * A job ad is not a flat list. It has a section that means "you will not get
 * an interview without this" and a section that means "it would be nice".
 * Scoring a missing "nice to have" as harshly as a missing requirement is the
 * single most misleading thing a matcher can do, because it sends people off
 * to learn the wrong thing.
 *
 * So each line of the job description is classified, and a skill takes the
 * strongest classification of any line it appears in.
 *
 * Headings carry over. "Nice to have:" on its own line sets the tone for the
 * bullets beneath it until the next heading resets it — which is how job ads
 * are actually written, with the qualifier stated once and the skills listed
 * under it.
 */

export type Emphasis = "required" | "preferred" | "neutral";

/**
 * Phrases that mark something as mandatory.
 *
 * `\d+\+? years?` is in here because "5+ years of Python" is a requirement
 * whatever section it sits in — it is the most common way a hard filter gets
 * written without the word "required" anywhere near it.
 */
const REQUIRED_PATTERN =
  /\b(?:required|requirements|must[- ]have|must have|essential|mandatory|minimum qualifications|basic qualifications|you (?:must|will) have|we require|non[- ]negotiable|at least \d+|\d+\+? years?)\b/i;

/**
 * Phrases that mark something as optional.
 *
 * Checked before the required pattern, because "preferred but not required"
 * and "not required" both contain the word "required" and both mean the
 * opposite of it.
 */
const PREFERRED_PATTERN =
  /\b(?:nice[- ]to[- ]have|nice to have|bonus|a plus|pluses|preferred|preferable|desirable|advantageous|would be (?:a )?(?:plus|great|nice)|ideally|optional|not required|good to have|we'd love|we would love)\b/i;

/**
 * Negated optionality: "TypeScript is not a nice-to-have".
 *
 * Job ads use this construction precisely because it is emphatic, so reading
 * it as the opposite of what it means is the worst available answer. These
 * occurrences are deleted from the line before the optional-phrase test runs,
 * which leaves the line to be judged on whatever else it says — usually the
 * "Requirements" heading above it.
 *
 * Note that "preferred but not required" is deliberately not caught: there
 * "not" negates *required*, not *preferred*, and the line really is optional.
 */
const NEGATED_PREFERRED_PATTERN =
  /\b(?:not|rather than|more than|beyond)\s+(?:just\s+|merely\s+|simply\s+|only\s+|as\s+)*(?:an?\s+)?(?:nice[- ]to[- ]have|nice to have|bonus|optional|desirable|a plus|plus)\b/gi;

/** The tone a single line declares on its own, ignoring any heading above it. */
export function toneOfLine(line: string): Emphasis {
  const withoutNegated = line.replace(NEGATED_PREFERRED_PATTERN, " ");

  if (PREFERRED_PATTERN.test(withoutNegated)) {
    return "preferred";
  }

  if (REQUIRED_PATTERN.test(line)) {
    return "required";
  }

  return "neutral";
}

/**
 * Whether a line introduces a section rather than being content itself.
 *
 * Two shapes count. A line ending in a colon is the unambiguous case
 * ("Requirements:"). A short line that declares a tone and does not end in
 * sentence punctuation is the other ("Nice to have", "Bonus points"), which
 * is common enough to be worth catching.
 */
export function isHeading(line: string): boolean {
  const trimmed = line.trim();

  if (trimmed.length === 0) {
    return false;
  }

  if (trimmed.endsWith(":")) {
    return true;
  }

  return (
    trimmed.length <= 50 && !/[.!?]$/.test(trimmed) && toneOfLine(trimmed) !== "neutral"
  );
}

/**
 * Whether a line is an item in a list.
 *
 * Covers the bullet characters job ads use and numbered items. Needed to
 * tell where a section ends: see `emphasisBySkill`.
 */
function isListItem(line: string): boolean {
  return /^\s*(?:[-*•–—+]|\d+[.)])\s+/.test(line);
}

/** Strongest wins: an explicit requirement outranks a passing mention. */
const EMPHASIS_RANK: Record<Emphasis, number> = {
  required: 2,
  neutral: 1,
  preferred: 0,
};

function strongest(left: Emphasis, right: Emphasis): Emphasis {
  return EMPHASIS_RANK[left] >= EMPHASIS_RANK[right] ? left : right;
}

/**
 * The emphasis the job description places on each skill it mentions.
 *
 * Only skills found here get an entry. Callers resolve a miss to "neutral",
 * which is correct: the whole-document pass in the scorer is the authority on
 * *which* skills a job mentions, and this pass only refines *how*. A skill
 * whose name straddles a line break is found by the former and missed by the
 * latter, and defaulting to neutral is the right answer in that case.
 */
export function emphasisBySkill(jobDescription: string): Map<string, Emphasis> {
  const found = new Map<string, Emphasis>();
  let sectionTone: Emphasis = "neutral";
  let afterBlankLine = false;

  for (const line of jobDescription.split(/\r?\n/)) {
    if (line.trim().length === 0) {
      afterBlankLine = true;
      continue;
    }

    const ownTone = toneOfLine(line);
    const heading = isHeading(line);

    /*
     * A section ends where its list does.
     *
     * Job ads close a "Nice to have" list and then carry on in prose — "Day
     * to day you will be in SQL and Python" — and that prose is not part of
     * the optional list. Without this, the heading's tone bleeds to the
     * bottom of the document and marks the job's core work as a bonus.
     *
     * A blank line alone is not enough, because lists often have blank lines
     * between items. It takes a blank line *and* a return to prose.
     */
    if (afterBlankLine && !heading && !isListItem(line)) {
      sectionTone = "neutral";
    }

    afterBlankLine = false;

    if (heading) {
      sectionTone = ownTone;
    }

    // A line's own wording beats the heading it sits under.
    const tone = ownTone === "neutral" ? sectionTone : ownTone;

    for (const id of extractSkillIds(line)) {
      const existing = found.get(id);

      found.set(id, existing === undefined ? tone : strongest(existing, tone));
    }
  }

  return found;
}
