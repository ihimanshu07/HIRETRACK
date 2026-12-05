import { z } from "zod";

import {
  MAX_JOB_DESCRIPTION_CHARS,
  MIN_JOB_DESCRIPTION_CHARS,
} from "@/lib/matching/constants";

/**
 * Input contract for running a match.
 *
 * The same schema runs in the browser and on the server. The client copy is
 * there so the user gets told about a 12,000-character paste before waiting
 * for a round trip; the server copy is there because the client copy is
 * advice, not enforcement, and anyone can post whatever they like to a
 * server action.
 */

export const jobDescriptionSchema = z
  .string()
  .trim()
  .min(
    MIN_JOB_DESCRIPTION_CHARS,
    `Paste a bit more of the job description — at least ${MIN_JOB_DESCRIPTION_CHARS} characters, or there is nothing to match against.`,
  )
  .max(
    MAX_JOB_DESCRIPTION_CHARS,
    `That is longer than ${MAX_JOB_DESCRIPTION_CHARS.toLocaleString()} characters. Paste the requirements and responsibilities; the company boilerplate does not affect the score.`,
  );

export const runMatchSchema = z.object({
  applicationId: z.string().min(1, "Missing application"),
  resumeVersionId: z.string().min(1, "Choose a resume"),
  jobDescription: jobDescriptionSchema,
});

export type RunMatchInput = z.infer<typeof runMatchSchema>;
