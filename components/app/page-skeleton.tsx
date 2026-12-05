import { Skeleton } from "@/components/ui/skeleton";

/**
 * The shape of a page, before the page.
 *
 * A route-level `loading.tsx` is what makes a navigation feel instant: Next
 * shows it the moment a link is clicked, so the person sees the new page's
 * layout arrive immediately rather than the old page sitting there while a
 * query runs.
 *
 * These deliberately echo the real layout's proportions — a title bar, then
 * whatever that page is made of. A spinner would be less work and would
 * tell the eye nothing about what is coming; a skeleton that matches means
 * the content lands where it was already being looked for, with no jump.
 */
export function PageHeaderSkeleton({ withAction = true }: { withAction?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      {withAction ? <Skeleton className="h-9 w-36" /> : null}
    </div>
  );
}

/** A stack of rows, as a table or a list renders. */
export function RowsSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  );
}

/** Panels side by side, as the board and the analytics page render. */
export function PanelsSkeleton({
  panels = 3,
  height = "h-64",
}: {
  panels?: number;
  height?: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: panels }, (_, index) => (
        <Skeleton key={index} className={`w-full ${height}`} />
      ))}
    </div>
  );
}
