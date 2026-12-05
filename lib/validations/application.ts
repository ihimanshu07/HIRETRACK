import { z } from "zod";

import { APPLICATION_SOURCES, APPLICATION_STATUSES } from "@/lib/applications/constants";
import { MAX_JOB_DESCRIPTION_CHARS } from "@/lib/matching/constants";

/**
 * HTML inputs submit "" for anything the user left blank, so every optional
 * text field turns "" into undefined rather than storing an empty string.
 */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .optional()
    .transform((value) => (value ? value : undefined));

/**
 * Every field takes a string in, because that is what an HTML form submits,
 * and this one schema validates both the browser and the server action. Note
 * `z.coerce.number()` is avoided deliberately: it turns "" into 0.
 */
const optionalAmount = (label: string) =>
  z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? Number(value) : undefined))
    .refine((value) => value === undefined || Number.isFinite(value), {
      message: `${label} must be a number`,
    })
    .refine((value) => value === undefined || Number.isInteger(value), {
      message: `${label} must be a whole number`,
    })
    .refine((value) => value === undefined || value >= 0, {
      message: `${label} cannot be negative`,
    })
    .refine((value) => value === undefined || value <= 100_000_000, {
      message: `${label} looks too large`,
    });

const optionalDate = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? new Date(value) : undefined))
  .refine((value) => value === undefined || !Number.isNaN(value.getTime()), {
    message: "Enter a valid date",
  });

/** Accepts a bare host ("acme.com/jobs/1") and normalises it to https. */
const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((value) => {
    if (!value) {
      return undefined;
    }

    return /^https?:\/\//i.test(value) ? value : `https://${value}`;
  })
  .refine(
    (value) => {
      if (!value) {
        return true;
      }

      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Enter a valid URL" },
  )
  .refine((value) => !value || value.length <= 2048, { message: "That URL is too long" });

export const applicationSchema = z
  .object({
    company: z
      .string()
      .trim()
      .min(1, "Enter the company")
      .max(120, "Company must be at most 120 characters"),
    role: z
      .string()
      .trim()
      .min(1, "Enter the role")
      .max(120, "Role must be at most 120 characters"),
    status: z.enum(APPLICATION_STATUSES),
    source: z.enum(APPLICATION_SOURCES),
    jobUrl: optionalUrl,
    location: optionalText(120, "Location"),
    salaryMin: optionalAmount("Minimum salary"),
    salaryMax: optionalAmount("Maximum salary"),
    salaryCurrency: z
      .string()
      .trim()
      .toUpperCase()
      .length(3, "Use a 3-letter currency code")
      .default("USD"),
    resumeVersion: optionalText(80, "Resume version"),
    /*
     * The posting's own text, which job-link import fills in and the user can
     * edit. Capped at the matcher's ceiling rather than an arbitrary number,
     * so anything that saves here can be scored without being clipped again.
     */
    jobDescription: optionalText(MAX_JOB_DESCRIPTION_CHARS, "Job description"),
    notes: optionalText(5000, "Notes"),
    appliedAt: optionalDate,
  })
  .refine(
    (values) =>
      values.salaryMin === undefined ||
      values.salaryMax === undefined ||
      values.salaryMax >= values.salaryMin,
    { message: "Maximum salary must be at least the minimum", path: ["salaryMax"] },
  )
  .refine((values) => !values.appliedAt || values.appliedAt.getTime() <= Date.now() + 86_400_000, {
    message: "Applied date cannot be in the future",
    path: ["appliedAt"],
  });

export type ApplicationFormInput = z.input<typeof applicationSchema>;
export type ApplicationFormValues = z.output<typeof applicationSchema>;

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a name")
    .max(120, "Name must be at most 120 characters"),
  role: optionalText(120, "Role"),
  email: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined))
    .refine((value) => value === undefined || z.email().safeParse(value).success, {
      message: "Enter a valid email address",
    }),
  linkedinUrl: optionalUrl,
  phone: optionalText(40, "Phone"),
  notes: optionalText(2000, "Notes"),
});

export type ContactFormInput = z.input<typeof contactSchema>;

/** A cuid, which is all any action needs to accept as an id. */
export const idSchema = z.string().min(1).max(64);

/**
 * A board drag. `position` is only ever a sort key, so the bounds are just
 * sanity limits rather than a security control.
 */
export const moveApplicationSchema = z.object({
  id: idSchema,
  status: z.enum(APPLICATION_STATUSES),
  position: z.number().finite().min(-1e12).max(1e12),
});

export type MoveApplicationInput = z.infer<typeof moveApplicationSchema>;
