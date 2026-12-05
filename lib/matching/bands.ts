/**
 * Turning a number into a word.
 *
 * The bands are set against what the formula can actually produce, not
 * against a naive 0–100 intuition. Perfect skill coverage contributes 70,
 * and the similarity half contributes roughly 8 of its 30 even on an
 * excellent pairing, so a genuinely strong match lands in the mid-70s and
 * nothing realistic reaches 90. Calling 78 a "C grade" would be a lie told
 * by the scale rather than by the engine.
 *
 * The word matters as much as the colour: the ring is tinted by band, but
 * the label is always written out, so the meaning survives greyscale,
 * colour-blindness and a printed page.
 */

export type ScoreBand = {
  id: "strong" | "good" | "partial" | "weak";
  label: string;
  /** One line explaining what this score is telling the user to do. */
  summary: string;
  /** Tailwind class for the ring's filled arc. */
  stroke: string;
  /** Tailwind class for the figure. */
  text: string;
};

const BANDS: readonly (ScoreBand & { floor: number })[] = [
  {
    floor: 65,
    id: "strong",
    label: "Strong",
    summary: "You cover what this job asks for. Worth applying to.",
    stroke: "stroke-[var(--stage-interview)]",
    text: "text-foreground",
  },
  {
    floor: 45,
    id: "good",
    label: "Good",
    summary: "A real overlap with some gaps. Worth tailoring before you send it.",
    stroke: "stroke-[var(--stage-assessment)]",
    text: "text-foreground",
  },
  {
    floor: 22,
    id: "partial",
    label: "Partial",
    summary: "Some of this job is in your resume and a lot of it is not.",
    stroke: "stroke-[var(--stage-applied)]",
    text: "text-foreground",
  },
  {
    floor: 0,
    id: "weak",
    label: "Weak",
    summary: "Little in common. Check you picked the right resume before rewriting it.",
    stroke: "stroke-[var(--stage-rejected)]",
    text: "text-muted-foreground",
  },
];

export function scoreBand(score: number): ScoreBand {
  // Ordered high to low, so the first floor the score clears is its band.
  const band = BANDS.find((candidate) => score >= candidate.floor) ?? BANDS[BANDS.length - 1];

  return band;
}
