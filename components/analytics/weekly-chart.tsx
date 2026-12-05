"use client";

import { useId, useState } from "react";

import type { WeeklyPoint } from "@/lib/data/analytics";

/**
 * Applications sent per week.
 *
 * Columns rather than a line: an application is a discrete event on a
 * particular day, and a line between weekly totals draws a continuous
 * quantity that was never continuous. Bars also make a zero week visible
 * as a gap on the baseline, which is the thing worth noticing.
 *
 * One series, so one hue and no legend — the heading already says what is
 * plotted. Every bar is the same colour: shading them by height would
 * encode the value twice and spend the only free channel on nothing.
 *
 * A client component because of the hover layer. Each column has a hit
 * area spanning the full height of the plot, so a zero week — a bar of no
 * height at all — is still hoverable, and the pointer never has to find a
 * 6px target.
 */

function weekLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function WeeklyChart({ points }: { points: WeeklyPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const headingId = useId();

  const peak = Math.max(1, ...points.map((point) => point.applied));
  // Round the axis top to something a person would choose.
  const top = peak <= 4 ? peak : Math.ceil(peak / 2) * 2;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative flex h-44 items-end gap-[2px]" role="presentation">
        {/* Hairline gridlines, one step off the surface, never dashed. */}
        {[0, 0.5, 1].map((fraction) => (
          <span
            key={fraction}
            aria-hidden
            className="pointer-events-none absolute right-0 left-0 border-t border-border"
            style={{ bottom: `${fraction * 100}%` }}
          />
        ))}

        {points.map((point, index) => {
          const height = (point.applied / top) * 100;
          const isActive = active === index;

          return (
            <button
              key={point.weekStart}
              type="button"
              // The hit area is the whole column, floor to ceiling.
              className="group relative flex h-full min-w-0 flex-1 cursor-default items-end rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              onMouseEnter={() => setActive(index)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(index)}
              onBlur={() => setActive(null)}
              aria-describedby={headingId}
            >
              <span
                className={`w-full rounded-t-[4px] transition-colors ${
                  isActive ? "bg-[var(--funnel-4)]" : "bg-primary"
                }`}
                style={{ height: `${Math.max(height, point.applied > 0 ? 2 : 0)}%` }}
              />

              {isActive ? (
                <span
                  role="status"
                  className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap shadow-sm"
                >
                  <span className="font-medium">
                    {point.applied} {point.applied === 1 ? "application" : "applications"}
                  </span>
                  <span className="text-muted-foreground">
                    {" "}
                    · week of {weekLabel(point.weekStart)}
                  </span>
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Only the ends are labelled: sixteen dates along the foot of a
          chart this wide would collide, and the tooltip carries the rest. */}
      <div className="flex justify-between text-xs text-faint">
        <span>{points.length > 0 ? weekLabel(points[0].weekStart) : ""}</span>
        <span id={headingId} className="sr-only">
          Hover or focus a column for that week&rsquo;s total.
        </span>
        <span>
          {points.length > 0 ? weekLabel(points[points.length - 1].weekStart) : ""}
        </span>
      </div>
    </div>
  );
}
