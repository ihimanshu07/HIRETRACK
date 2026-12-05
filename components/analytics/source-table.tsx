import { SOURCE_LABELS } from "@/lib/applications/constants";
import type { SourcePerformance } from "@/lib/data/analytics";

/**
 * How each source performs, as a meter list.
 *
 * A name, a bar and a figure per row, bars on a shared baseline. This is
 * several ratios each against its own whole — exactly the case a meter
 * list answers better than a chart, because the denominators differ and a
 * grouped bar chart would invite comparing two counts that are not
 * comparable.
 *
 * One hue for every bar. Sources are nominal — LinkedIn is not "more" than
 * a referral — so shading them by rate would be a value ramp on nominal
 * categories, encoding the bar's own length a second time.
 *
 * The denominator is printed on every row because a 100% response rate
 * from one application is not a finding, and a rate shown without its n
 * invites exactly that mistake.
 */
export function SourceTable({ rows }: { rows: SourcePerformance[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Nothing to compare yet. Once you have applied to a few places from
        different sources, this shows which ones actually answer.
      </p>
    );
  }

  return (
    <table className="w-full text-sm">
      <caption className="sr-only">
        Response rate by source, with the number of applications each rate is
        based on.
      </caption>
      <thead>
        <tr className="text-left text-xs text-muted-foreground">
          <th scope="col" className="pb-2 font-normal">
            Source
          </th>
          <th scope="col" className="pb-2 font-normal">
            Heard back
          </th>
          <th scope="col" className="pb-2 pr-3 text-right font-normal">
            Applied
          </th>
          <th scope="col" className="pb-2 pl-3 text-right font-normal">
            Interviewed
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.source} className="border-t border-border">
            <th scope="row" className="py-2 pr-4 font-normal whitespace-nowrap">
              {SOURCE_LABELS[row.source]}
            </th>
            <td className="w-full py-2 pr-4">
              <span className="flex items-center gap-2.5">
                <span className="h-2 min-w-0 flex-1 rounded-full bg-raised">
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${(row.responseRate ?? 0) * 100}%` }}
                  />
                </span>
                <span className="w-10 shrink-0 text-right tabular-nums">
                  {row.responseRate === null
                    ? "—"
                    : `${Math.round(row.responseRate * 100)}%`}
                </span>
              </span>
            </td>
            <td className="py-2 pr-3 text-right tabular-nums text-muted-foreground">
              {row.applied}
            </td>
            <td className="py-2 pl-3 text-right tabular-nums text-muted-foreground">
              {row.interviewed}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
