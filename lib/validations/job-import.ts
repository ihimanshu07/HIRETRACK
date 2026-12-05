import { z } from "zod";

import { idSchema } from "./application";

/**
 * Input contract for importing a job link.
 *
 * Deliberately permissive about the URL's *shape*: `lib/jobs/url.ts` does the
 * real parsing and the real refusing, and duplicating that judgement here
 * would mean two places to keep in step. This schema only bounds the length
 * and rejects an empty box, which is what the form needs to show an error
 * without a round trip.
 */
export const importJobSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, "Paste the link to the posting")
    .max(2048, "That link is too long to be a job posting"),
  /**
   * Optional: when present, the fetched description is scored against this
   * resume straight away, so the user sees the skill gap before they decide
   * whether the application is worth tracking.
   */
  resumeVersionId: idSchema.optional(),
});

export type ImportJobInput = z.infer<typeof importJobSchema>;
