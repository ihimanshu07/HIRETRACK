"use client";

import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/applications/status-badge";
import { Checkbox } from "@/components/ui/checkbox";
import type { ApplicationStatus, ReminderType } from "@/generated/prisma/enums";
import { setReminderCompletedAction } from "@/lib/actions/reminders";
import { formatInZone, relativeDaysInZone } from "@/lib/time";
import { REMINDER_TYPE_LABELS } from "@/lib/reminders/constants";

export type ReminderListRow = {
  id: string;
  type: ReminderType;
  dueAt: Date;
  note: string | null;
  completedAt: Date | null;
  application: {
    id: string;
    company: string;
    role: string;
    status: ApplicationStatus;
  };
};

/**
 * A group of reminders across applications.
 *
 * The only mutation here is done/not done — editing and deleting live on the
 * application the reminder belongs to, so there is one place that owns the
 * full form.
 */
export function ReminderList({
  reminders,
  emptyMessage,
  timeZone,
}: {
  reminders: ReminderListRow[];
  emptyMessage: string;
  /** The user's configured zone, so the list and the email read alike. */
  timeZone: string;
}) {
  const [isPending, startTransition] = useTransition();
  const now = new Date();

  const toggle = (reminder: ReminderListRow) => {
    const completing = reminder.completedAt === null;

    startTransition(async () => {
      const result = await setReminderCompletedAction(reminder.id, completing);

      if (result.ok) {
        toast.success(completing ? "Marked done" : "Reopened");
      } else {
        toast.error(result.message ?? "Could not update the reminder.");
      }
    });
  };

  if (reminders.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <ul className="flex flex-col divide-y">
      {reminders.map((reminder) => {
        const done = reminder.completedAt !== null;
        const overdue = !done && reminder.dueAt < now;

        return (
          <li key={reminder.id} className="flex items-start gap-3 py-3">
            <Checkbox
              id={`row-${reminder.id}`}
              checked={done}
              disabled={isPending}
              onCheckedChange={() => toggle(reminder)}
              aria-label={
                done
                  ? `Reopen ${REMINDER_TYPE_LABELS[reminder.type]} for ${reminder.application.company}`
                  : `Mark ${REMINDER_TYPE_LABELS[reminder.type]} for ${reminder.application.company} done`
              }
              className="mt-1"
            />

            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/applications/${reminder.application.id}`}
                  className={`text-sm font-medium underline-offset-4 hover:underline ${
                    done ? "text-muted-foreground line-through" : ""
                  }`}
                >
                  {reminder.application.company}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  {reminder.application.role}
                </span>
                <StatusBadge status={reminder.application.status} />
                {/* A word, not a pill: one red dot of type says it, and a
                    list of twelve badges says nothing. */}
                {overdue ? (
                  <span className="text-xs text-destructive">Overdue</span>
                ) : null}
              </div>

              {/* Space-separated, not dot-joined: a middle-dot meta string is
                  template chrome and reads no more clearly. */}
              <p className="flex flex-wrap items-baseline gap-x-3 text-xs text-muted-foreground">
                <span>{REMINDER_TYPE_LABELS[reminder.type]}</span>
                <span>{formatInZone(reminder.dueAt, timeZone)}</span>
                {done ? null : <span>{relativeDaysInZone(reminder.dueAt, now, timeZone)}</span>}
              </p>

              {reminder.note ? (
                <p className="text-xs whitespace-pre-line text-muted-foreground">
                  {reminder.note}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
