import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STAGE_MARK, STATUS_LABELS } from "@/lib/applications/constants";
import { cn } from "@/lib/utils";

/**
 * A stage, shown as a mark plus its name.
 *
 * Not a pill: a filled badge on every row turns a list of thirty applications
 * into thirty competing blobs. A 6px dot and the stage written out reads at a
 * glance, keeps the row quiet, and means the colour is never the only thing
 * saying what stage this is.
 */
export function StatusBadge({
  status,
  className,
}: {
  status: ApplicationStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-sm whitespace-nowrap text-foreground",
        className,
      )}
    >
      <span className={cn("size-1.5 shrink-0 rounded-full", STAGE_MARK[status])} aria-hidden />
      {STATUS_LABELS[status]}
    </span>
  );
}
