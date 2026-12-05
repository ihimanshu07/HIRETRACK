import { scoreBand } from "@/lib/matching/bands";
import { cn } from "@/lib/utils";

/**
 * The headline score, as a ring.
 *
 * A ring rather than a bar because this number has no natural neighbour to
 * be compared against — it is one reading, like a dial, not one row of a
 * chart. The arc is deliberately thin and the figure large: the number is
 * the content and the ring is the frame, not the other way round.
 *
 * Accessibility: the whole thing is one labelled image to a screen reader,
 * announcing "Match score 78 out of 100. Strong." The band word is also
 * printed under the figure, so colour never carries meaning alone.
 */

type ScoreRingProps = {
  score: number;
  /** Diameter in pixels. */
  size?: number;
  className?: string;
};

export function ScoreRing({ score, size = 128, className }: ScoreRingProps) {
  const band = scoreBand(score);
  const strokeWidth = size < 80 ? 4 : 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (Math.max(0, Math.min(100, score)) / 100) * circumference;

  return (
    <div
      className={cn("relative shrink-0", className)}
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Match score ${score} out of 100. ${band.label}.`}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        // Starts the arc at twelve o'clock instead of three.
        className="-rotate-90"
        aria-hidden
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className="stroke-subtle"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference}`}
          className={band.stroke}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={cn("display leading-none", band.text)}
          style={{ fontSize: size * 0.34 }}
        >
          {score}
        </span>
        <span
          className="text-muted-foreground"
          style={{ fontSize: Math.max(10, size * 0.1) }}
        >
          {band.label}
        </span>
      </div>
    </div>
  );
}
