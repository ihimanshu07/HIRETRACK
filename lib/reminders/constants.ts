import type { ReminderType } from "@/generated/prisma/enums";

export const REMINDER_TYPES = [
  "FOLLOW_UP",
  "INTERVIEW",
  "DEADLINE",
  "OTHER",
] as const satisfies readonly ReminderType[];

export const REMINDER_TYPE_LABELS: Record<ReminderType, string> = {
  FOLLOW_UP: "Follow up",
  INTERVIEW: "Interview",
  DEADLINE: "Deadline",
  OTHER: "Other",
};

/**
 * How far ahead the cron query looks before narrowing per user.
 *
 * Zones run from UTC-12 to UTC+14, so the end of "today" somewhere on earth is
 * at most ~38 hours after the server's now. 48 keeps the query simple and the
 * per-user filter below exact.
 */
export const DIGEST_HORIZON_HOURS = 48;
