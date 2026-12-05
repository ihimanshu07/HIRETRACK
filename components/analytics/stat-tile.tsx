import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * One headline number.
 *
 * A single current value is a stat tile, not a one-bar bar chart — the
 * number *is* the chart, and drawing a bar beside it adds ink without
 * adding information.
 *
 * The figure is set in the sans face at a large size with proportional
 * figures. `tabular-nums` is deliberately switched off here: equal-width
 * digits are for columns that have to line up vertically, and at display
 * size they make a number like 121 look gappy. The app turns them on
 * globally in `body`, so this has to turn them back off.
 */
export function StatTile({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 rounded-xl border border-border bg-surface px-5 py-4",
        className,
      )}
    >
      <span className="text-sm font-medium">{label}</span>
      <span className="font-sans text-[2rem] leading-none font-semibold [font-variant-numeric:proportional-nums]">
        {value}
      </span>
      {hint ? <span className="text-xs text-faint">{hint}</span> : null}
    </div>
  );
}

/** What a tile shows when the search has not produced the number yet. */
export function noValue(): ReactNode {
  return <span className="text-muted-foreground">—</span>;
}
