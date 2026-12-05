import { z } from "zod";

/** How long a link may live. `0` means it does not expire on its own. */
export const SHARE_EXPIRY_CHOICES = [7, 30, 90, 0] as const;

export const MAX_SHARE_LABEL_CHARS = 60;

/**
 * Creating a share link.
 *
 * The label is for the owner, not the viewer: it is how you tell "the one I
 * sent my mentor" from "the one I sent my sister" six weeks later, when
 * revoking the right one depends on knowing which is which.
 */
export const createShareLinkSchema = z.object({
  label: z
    .string()
    .trim()
    .max(MAX_SHARE_LABEL_CHARS, `Keep the label under ${MAX_SHARE_LABEL_CHARS} characters.`)
    .optional()
    .transform((value) => (value ? value : undefined)),
  expiresInDays: z
    .number()
    .int()
    .refine(
      (value) => (SHARE_EXPIRY_CHOICES as readonly number[]).includes(value),
      "Choose one of the offered durations.",
    ),
});

export type CreateShareLinkInput = z.infer<typeof createShareLinkSchema>;
