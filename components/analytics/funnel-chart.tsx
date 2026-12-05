import { STATUS_LABELS } from "@/lib/applications/constants";
import type { FunnelStep } from "@/lib/data/analytics";

/**
 * The conversion funnel.
 *
 * Horizontal bars on one baseline, because the reader's job is to compare
 * four values exactly and find where the drop-off is — bars on a shared
 * baseline do that better than any other form.
 *
 * The stages are an ordered category, so they take the ordinal ramp: one
 * hue, light to dark, deepening as the funnel progresses. That reinforces
 * the order without double-encoding the length. The ramp's four steps were
 * validated for monotone lightness, step separation and contrast against
 * the card surface; the values live in `globals.css`.
 *
 * Each bar carries one number at its tip — the count. The conversion
 * percentage is a second number, so it goes in the row label rather than
 * competing with the first at the bar end.
 */

const RAMP = ["bg-funnel-1", "bg-funnel-2", "bg-funnel-3", "bg-funnel-4"] as const;

export function FunnelChart({ steps }: { steps: FunnelStep[] }) {
  const widest = Math.max(1, ...steps.map((step) => step.reached));

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {steps.map((step, index) => {
          const share = step.reached / widest;

          return (
            <li key={step.status} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm">{STATUS_LABELS[step.status]}</span>
                {step.conversionFromPrevious === null ? null : (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {Math.round(step.conversionFromPrevious * 100)}% of the stage above
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {/* The track is the full width; the fill is the data. */}
                <div className="h-5 min-w-0 flex-1 rounded-sm bg-raised">
                  <div
                    className={`h-full rounded-r-[4px] ${RAMP[index]}`}
                    style={{ width: `${Math.max(share * 100, step.reached > 0 ? 1.5 : 0)}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 text-right text-sm tabular-nums">
                  {step.reached}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
