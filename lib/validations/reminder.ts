import { z } from "zod";

import { REMINDER_TYPES } from "@/lib/reminders/constants";
import { isValidTimeZone, wallClockToInstant } from "@/lib/time";

/**
 * Reminders, validated once for both the browser and the server action.
 *
 * `dueAt` arrives as the value of an `<input type="datetime-local">`: a
 * wall-clock string with no zone at all ("2026-12-09T09:00"). Which instant
 * that names depends entirely on the zone it is read in, so the schema is a
 * factory that takes one. Both sides pass the user's configured zone — the
 * same one the daily digest uses — so a reminder means the same moment in the
 * browser, in the action, and in the email.
 */
export function makeReminderSchema(timeZone: string) {
  return z.object({
    type: z.enum(REMINDER_TYPES, { message: "Choose a reminder type" }),

    dueAt: z
      .string()
      .trim()
      .min(1, "A due date is required")
      // Read in the user's configured zone, not the runtime's: the browser and
      // the server must agree on which instant "09:30" names.
      .transform((value) => wallClockToInstant(value, timeZone))
      .refine((value): value is Date => value !== null, {
        message: "Enter a valid date and time",
      })
      .refine((value) => value.getFullYear() <= 2200, { message: "That date is too far ahead" }),

    note: z
      .string()
      .trim()
      .max(500, "Note must be at most 500 characters")
      .optional()
      .transform((value) => (value ? value : undefined)),
  });
}

// Taken from the factory's return type, so no throwaway schema instance has
// to exist just to carry the types.
type ReminderSchema = ReturnType<typeof makeReminderSchema>;

export type ReminderFormInput = z.input<ReminderSchema>;
export type ReminderFormValues = z.output<ReminderSchema>;

/** Digest preferences. The timezone decides what "due today" means. */
export const digestSettingsSchema = z.object({
  timezone: z
    .string()
    .trim()
    .min(1, "Choose a time zone")
    .max(64)
    .refine(isValidTimeZone, { message: "That is not a recognised time zone" }),

  // A real boolean, not `z.coerce.boolean()`: coercion turns the string
  // "false" into true, which is exactly the wrong answer for a checkbox.
  digestOptIn: z.boolean(),
});

export type DigestSettingsInput = z.input<typeof digestSettingsSchema>;
