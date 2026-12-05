import { STATUS_LABELS } from "@/lib/applications/constants";
import type { StageDuration } from "@/lib/data/analytics";

/**
 * How long applications sit in each stage.
 *
 * Bars on one baseline, one hue — a single series of magnitudes. The
 * number at the tip is the median in days; the sample count sits in the
 * row label rather than at the bar end, because a bar's end label is one
 * number and a second would compete with it.
 *
 * Rows with very few completed spells are marked. A median of two is not a
 * median, and the page should say so rather than draw a confident bar.
 */
export function DurationChart({ rows }: { rows: StageDuration[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing has moved between stages yet, so there are no durations to
        measure.
      </p>
    );
  }

  const longest = Math.max(1, ...rows.map((row) => row.medianDays));

  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.status} className="flex flex-col gap-1">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm">{STATUS_LABELS[row.status]}</span>
            <span className="text-xs text-faint">
              {row.samples} {row.samples === 1 ? "move" : "moves"}
              {row.samples < 3 ? " — too few to rely on" : ""}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-4 min-w-0 flex-1 rounded-sm bg-raised">
              <div
                className="h-full rounded-r-[4px] bg-primary"
                style={{ width: `${Math.max((row.medianDays / longest) * 100, 1.5)}%` }}
              />
            </div>
            <span className="w-16 shrink-0 text-right text-sm tabular-nums">
              {row.medianDays < 1
                ? "under a day"
                : `${Math.round(row.medianDays)} ${Math.round(row.medianDays) === 1 ? "day" : "days"}`}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
