import { APPLICATION_STATUSES, STAGE_MARK, STATUS_LABELS } from "@/lib/applications/constants";

/**
 * The board, shown rather than described.
 *
 * A landing page gets one picture, and the honest one here is the board
 * itself: six columns, left to right, each a little emptier than the last.
 * The shape carries the argument — a search narrows — so the page does not
 * have to spend a paragraph saying so.
 *
 * The stage names are real text, not decoration, because this is the only
 * place the page names them. The cards under each name are blank on purpose:
 * a fake company list would invite reading, and there is nothing to read.
 */

/** Card counts per column. Rejected stays high: that is what a search is. */
const COLUMN_CARDS: Record<(typeof APPLICATION_STATUSES)[number], number> = {
  WISHLIST: 4,
  APPLIED: 3,
  ONLINE_ASSESSMENT: 2,
  INTERVIEW: 2,
  OFFER: 1,
  REJECTED: 2,
};

export function BoardPreview() {
  return (
    <div className="w-full rounded-[1.75rem] border border-border bg-surface p-5 sm:p-7">
      <ul className="grid grid-cols-3 gap-x-3 gap-y-7 sm:grid-cols-6 sm:gap-x-4">
        {APPLICATION_STATUSES.map((status) => (
          <li key={status} className="flex flex-col gap-3">
            <div className="flex items-center gap-1.5">
              <span className={`size-1.5 shrink-0 rounded-full ${STAGE_MARK[status]}`} aria-hidden />
              <span className="text-[0.6875rem] leading-tight text-muted-foreground">
                {STATUS_LABELS[status]}
              </span>
            </div>

            <div className="flex flex-col gap-1.5" aria-hidden>
              {Array.from({ length: COLUMN_CARDS[status] }).map((_, index) => (
                <div key={index} className="h-7 rounded-md bg-muted sm:h-8" />
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
