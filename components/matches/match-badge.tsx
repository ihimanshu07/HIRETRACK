import { scoreBand } from "@/lib/matching/bands";

/**
 * A match score, small enough to sit on a board card.
 *
 * The number is the whole badge. A ring at this size would be three
 * pixels of arc carrying no readable information, and a coloured dot with
 * no number would make the reader open the card to learn anything.
 *
 * The tint comes from the band, but the band name is never the only
 * signal: the figure itself is right there, and the accessible label
 * spells the whole thing out. On a column of cards the badges line up, so
 * `tabular-nums` keeps a 7 and a 1 the same width.
 */

const TINT: Record<string, string> = {
  strong: "border-[var(--funnel-3)] text-[var(--funnel-3)]",
  good: "border-[var(--funnel-2)] text-[var(--funnel-2)]",
  partial: "border-strong text-muted-foreground",
  weak: "border-strong text-faint",
};

export function MatchBadge({ score }: { score: number }) {
  const band = scoreBand(score);

  return (
    <span
      className={`shrink-0 rounded-full border px-1.5 py-px text-[0.6875rem] leading-tight tabular-nums ${TINT[band.id]}`}
      title={`Resume match: ${score} out of 100 (${band.label.toLowerCase()})`}
    >
      <span className="sr-only">Resume match score: </span>
      {score}
    </span>
  );
}
