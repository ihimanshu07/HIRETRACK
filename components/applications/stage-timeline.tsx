import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STATUS_LABELS } from "@/lib/applications/constants";
import { daysBetween, formatDateTime } from "@/lib/format";

export type TimelineEntry = {
  id: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  note: string | null;
  changedAt: Date;
};

/**
 * The append-only stage history, newest first, with the time spent in each
 * stage worked out from the gap to the entry below it.
 */
export function StageTimeline({ entries }: { entries: TimelineEntry[] }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">No stage changes recorded yet.</p>;
  }

  return (
    <ol className="flex flex-col gap-0">
      {entries.map((entry, index) => {
        const previous = entries[index + 1];
        const daysInPreviousStage = previous
          ? daysBetween(previous.changedAt, entry.changedAt)
          : null;

        return (
          <li key={entry.id} className="flex gap-4">
            <div className="flex flex-col items-center" aria-hidden>
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-border ring-4 ring-background" />
              {index < entries.length - 1 ? <span className="w-px flex-1 bg-border" /> : null}
            </div>

            <div className="flex flex-col gap-0.5 pb-6">
              <p className="text-sm font-medium">
                {entry.fromStatus
                  ? `${STATUS_LABELS[entry.fromStatus]} → ${STATUS_LABELS[entry.toStatus]}`
                  : `Added as ${STATUS_LABELS[entry.toStatus]}`}
              </p>
              <p className="flex flex-wrap items-baseline gap-x-3 text-xs text-muted-foreground">
                <span>{formatDateTime(entry.changedAt)}</span>
                {daysInPreviousStage !== null && entry.fromStatus ? (
                  <span>{`after ${daysInPreviousStage} day${daysInPreviousStage === 1 ? "" : "s"} in ${STATUS_LABELS[entry.fromStatus]}`}</span>
                ) : null}
              </p>
              {entry.note ? <p className="mt-1 text-sm text-muted-foreground">{entry.note}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
