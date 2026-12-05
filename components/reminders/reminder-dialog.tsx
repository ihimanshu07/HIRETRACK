"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";

import { instantToWallClock } from "@/lib/time";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { REMINDER_TYPES, REMINDER_TYPE_LABELS } from "@/lib/reminders/constants";
import {
  makeReminderSchema,
  type ReminderFormInput,
  type ReminderFormValues,
} from "@/lib/validations/reminder";

export const EMPTY_REMINDER: ReminderFormInput = {
  type: "FOLLOW_UP",
  dueAt: "",
  note: "",
};

/**
 * `2026-12-09T09:00`, the value a `datetime-local` input expects, read in the
 * user's configured zone rather than the browser's — so the form shows the
 * same clock as the list beside it and the email.
 */
export function toDateTimeLocal(
  value: Date | string | null | undefined,
  timeZone: string,
): string {
  if (!value) {
    return "";
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? "" : instantToWallClock(date, timeZone);
}

/**
 * Create/edit form for one reminder.
 *
 * The schema validates in the browser and again in the action, so a bypassed
 * client is not a way past validation. Raw strings are handed to the action;
 * the server parses them itself rather than trusting the client's transform.
 */
export function ReminderDialog({
  open,
  mode,
  defaultValues,
  timeZone,
  isPending,
  onClose,
  onSubmit,
}: {
  open: boolean;
  mode: "create" | "edit";
  defaultValues: ReminderFormInput;
  timeZone: string;
  isPending: boolean;
  onClose: () => void;
  onSubmit: (
    values: ReminderFormInput,
    setFieldError: (field: keyof ReminderFormInput, message: string) => void,
  ) => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
    // The resolver is typed by the schema's *output*, which differs from its
    // input (dueAt: Date vs string), so the three type arguments are needed.
  } = useForm<ReminderFormInput, unknown, ReminderFormValues>({
    resolver: zodResolver(makeReminderSchema(timeZone)),
    defaultValues,
    // Remounted per open (see the `key` at the call site), so the dialog never
    // shows the previous reminder's values for a frame.
  });

  const submit = () =>
    onSubmit(getValues(), (field, message) => setError(field, { message }));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "create" ? "Add reminder" : "Edit reminder"}</DialogTitle>
          <DialogDescription>
            Times are in {timeZone}, the zone from your settings — the same one
            the daily email uses.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(submit)} noValidate className="flex flex-col gap-6">
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(errors.type)}>
                <FieldLabel htmlFor="reminder-type">Type</FieldLabel>
                <Controller
                  control={control}
                  name="type"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="reminder-type" aria-invalid={Boolean(errors.type)}>
                        <SelectValue placeholder="Choose a type" />
                      </SelectTrigger>
                      <SelectContent>
                        {REMINDER_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {REMINDER_TYPE_LABELS[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldError errors={[errors.type]} />
              </Field>

              <Field data-invalid={Boolean(errors.dueAt)}>
                <FieldLabel htmlFor="reminder-due">Due</FieldLabel>
                <Input
                  id="reminder-due"
                  type="datetime-local"
                  aria-invalid={Boolean(errors.dueAt)}
                  {...register("dueAt")}
                />
                <FieldError errors={[errors.dueAt]} />
              </Field>
            </div>

            <Field data-invalid={Boolean(errors.note)}>
              <FieldLabel htmlFor="reminder-note">Note</FieldLabel>
              <Textarea
                id="reminder-note"
                rows={3}
                placeholder="Ping the recruiter about the take-home result"
                aria-invalid={Boolean(errors.note)}
                {...register("note")}
              />
              <FieldError errors={[errors.note]} />
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save reminder"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
