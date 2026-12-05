"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  EMPTY_REMINDER,
  ReminderDialog,
  toDateTimeLocal,
} from "@/components/reminders/reminder-dialog";
import { Empty, Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  createReminderAction,
  deleteReminderAction,
  setReminderCompletedAction,
  updateReminderAction,
} from "@/lib/actions/reminders";
import { formatInZone, relativeDaysInZone } from "@/lib/time";
import { REMINDER_TYPE_LABELS } from "@/lib/reminders/constants";
import type { ReminderFormInput } from "@/lib/validations/reminder";
import type { ReminderType } from "@/generated/prisma/enums";

export type ReminderRow = {
  id: string;
  type: ReminderType;
  dueAt: Date;
  note: string | null;
  completedAt: Date | null;
};

function toFormValues(reminder: ReminderRow, timeZone: string): ReminderFormInput {
  return {
    type: reminder.type,
    dueAt: toDateTimeLocal(reminder.dueAt, timeZone),
    note: reminder.note ?? "",
  };
}

export function RemindersSection({
  applicationId,
  reminders,
  timeZone,
}: {
  applicationId: string;
  reminders: ReminderRow[];
  /** The user's configured zone: every time below is read and shown in it. */
  timeZone: string;
}) {
  // null = closed; "new" = adding; a row = editing that reminder.
  const [editing, setEditing] = useState<ReminderRow | "new" | null>(null);
  const [isPending, startTransition] = useTransition();

  const now = new Date();

  const submit = (
    values: ReminderFormInput,
    setFieldError: (field: keyof ReminderFormInput, message: string) => void,
  ) => {
    const target = editing;

    if (!target) {
      return;
    }

    startTransition(async () => {
      const result =
        target === "new"
          ? await createReminderAction(applicationId, values)
          : await updateReminderAction(target.id, values);

      if (result.ok) {
        toast.success(target === "new" ? "Reminder added" : "Reminder updated");
        setEditing(null);
        return;
      }

      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          if (message) {
            setFieldError(field as keyof ReminderFormInput, message);
          }
        }
      }

      if (result.message) {
        toast.error(result.message);
      }
    });
  };

  const toggle = (reminder: ReminderRow) => {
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

  const remove = (reminder: ReminderRow) => {
    startTransition(async () => {
      const result = await deleteReminderAction(reminder.id);

      if (result.ok) {
        toast.success("Reminder deleted");
      } else {
        toast.error(result.message ?? "Could not delete the reminder.");
      }
    });
  };

  return (
    <Section
      id="reminders"
      title="Reminders"
      action={
        <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden />
          Add reminder
        </Button>
      }
    >
      {reminders.length === 0 ? (
        <Empty>
          No reminders on this one. Add a date to chase it and it appears on
          your reminders page and in one email each morning.
        </Empty>
      ) : (
        <ul className="flex flex-col divide-y">
          {reminders.map((reminder) => {
            const done = reminder.completedAt !== null;
            const overdue = !done && reminder.dueAt < now;

            return (
              <li key={reminder.id} className="flex items-start justify-between gap-4 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <Checkbox
                    id={`reminder-${reminder.id}`}
                    checked={done}
                    disabled={isPending}
                    onCheckedChange={() => toggle(reminder)}
                    aria-label={
                      done
                        ? `Reopen ${REMINDER_TYPE_LABELS[reminder.type]} reminder`
                        : `Mark ${REMINDER_TYPE_LABELS[reminder.type]} reminder done`
                    }
                    className="mt-0.5"
                  />

                  <div className="flex min-w-0 flex-col gap-1">
                    <label
                      htmlFor={`reminder-${reminder.id}`}
                      className="flex flex-wrap items-center gap-2 text-sm font-medium"
                    >
                      <span className={done ? "text-muted-foreground line-through" : undefined}>
                        {REMINDER_TYPE_LABELS[reminder.type]}
                      </span>
                      {overdue ? (
                        <span className="text-xs font-normal text-destructive">Overdue</span>
                      ) : null}
                    </label>

                    <p className="flex flex-wrap items-baseline gap-x-3 text-xs text-muted-foreground">
                      <span>{formatInZone(reminder.dueAt, timeZone)}</span>
                      {done ? null : (
                        <span>{relativeDaysInZone(reminder.dueAt, now, timeZone)}</span>
                      )}
                    </p>

                    {reminder.note ? (
                      <p className="text-xs whitespace-pre-line text-muted-foreground">
                        {reminder.note}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setEditing(reminder)}
                    aria-label={`Edit ${REMINDER_TYPE_LABELS[reminder.type]} reminder`}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() => remove(reminder)}
                    aria-label={`Delete ${REMINDER_TYPE_LABELS[reminder.type]} reminder`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing !== null ? (
        <ReminderDialog
          // Remounts per target, so the form's defaultValues are always the
          // row being edited rather than the previous one.
          key={editing === "new" ? "new" : editing.id}
          open
          mode={editing === "new" ? "create" : "edit"}
          defaultValues={editing === "new" ? EMPTY_REMINDER : toFormValues(editing, timeZone)}
          timeZone={timeZone}
          isPending={isPending}
          onClose={() => setEditing(null)}
          onSubmit={submit}
        />
      ) : null}
    </Section>
  );
}
