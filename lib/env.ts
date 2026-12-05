import { z } from "zod";

/**
 * Server-side environment contract.
 *
 * Validated once, at import time, so a missing or malformed variable fails
 * loudly on boot instead of surfacing as a confusing runtime error deep in a
 * request. Only variables the code actually reads today are listed here;
 * later phases extend the schema as they introduce new ones.
 *
 * Never import this from a Client Component — it would leak server config
 * into the browser bundle. Client-visible values must use the `NEXT_PUBLIC_`
 * prefix and their own schema.
 */
const serverEnvSchema = z
  .object({
    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL is required")
      .refine(
        (value) => value.startsWith("postgres://") || value.startsWith("postgresql://"),
        "DATABASE_URL must be a postgres:// or postgresql:// connection string",
      ),
    DIRECT_URL: z.string().optional(),

    /** Signs and encrypts the session cookie. `npx auth secret` generates one. */
    AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),

    /**
     * Google OAuth. Optional as a pair: with neither set the provider is simply
     * not offered, so the app runs without Google credentials. Setting exactly
     * one is a configuration mistake and is rejected below.
     */
    AUTH_GOOGLE_ID: z.string().min(1).optional(),
    AUTH_GOOGLE_SECRET: z.string().min(1).optional(),

    /** Only needed where the deployment URL cannot be inferred (not Vercel). */
    AUTH_URL: z.string().optional(),

    /**
     * Shared secret for the daily-digest cron endpoint. Vercel Cron sends it
     * as `Authorization: Bearer $CRON_SECRET`. The route fails closed when
     * this is unset, so an unconfigured deployment cannot be triggered by a
     * stranger who guesses the path.
     */
    CRON_SECRET: z.string().min(16, "CRON_SECRET must be at least 16 characters").optional(),

    /**
     * SMTP connection for outgoing mail, as one URL:
     *   smtps://user:pass@smtp.example.com:465
     * Unset means mail is not sent: the digest is written to the server log
     * instead, which is what you want locally and in CI.
     */
    SMTP_URL: z.string().optional(),

    /** Envelope sender. Must be a domain your SMTP provider will send for. */
    EMAIL_FROM: z.string().default("HireTrack <noreply@hiretrack.local>"),

    /** Public origin used to build links inside emails, where no request exists. */
    APP_URL: z.string().optional(),

    /**
     * Resume Match, optional model pass (Phase 6).
     *
     * Off unless this is literally "true". With it off, nothing in the app
     * contacts a model: the score, the skill findings and the advice are all
     * computed on this server. With it on, a user can press one button on a
     * finished result to have the advice rewritten, which sends that job
     * description and that resume's text to the Anthropic API.
     *
     * A string rather than a boolean because environment variables are
     * strings, and `Boolean("false")` is `true` — a trap worth not setting.
     */
    MATCH_LLM_SUGGESTIONS: z
      .enum(["true", "false"], {
        message: 'MATCH_LLM_SUGGESTIONS must be exactly "true" or "false"',
      })
      .default("false"),

    /**
     * Job-link import, optional model pass.
     *
     * Off unless this is literally "true". With it off, importing a job link
     * still works: the page's schema.org JSON-LD, meta tags and visible text
     * are read on this server, which is enough for most of the market. With
     * it on, a page that published no structured data gets a second pass
     * that sends that page's text — not the user's resume, and nothing about
     * the user — to the Anthropic API.
     *
     * Separate from MATCH_LLM_SUGGESTIONS because the two send different
     * things to a third party. One sends the applicant's resume; this one
     * sends a public web page. A deployment may reasonably want the second
     * without the first.
     */
    JOB_IMPORT_LLM: z
      .enum(["true", "false"], {
        message: 'JOB_IMPORT_LLM must be exactly "true" or "false"',
      })
      .default("false"),

    /** Read when either model pass is "true", and required then. */
    ANTHROPIC_API_KEY: z.string().min(1).optional(),

    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  })
  .refine(
    (value) =>
      (value.MATCH_LLM_SUGGESTIONS === "false" && value.JOB_IMPORT_LLM === "false") ||
      Boolean(value.ANTHROPIC_API_KEY),
    {
      message:
        "ANTHROPIC_API_KEY is required when MATCH_LLM_SUGGESTIONS or JOB_IMPORT_LLM is \"true\". Leave both flags unset to run without a model.",
      path: ["ANTHROPIC_API_KEY"],
    },
  )
  .refine(
    (value) => Boolean(value.AUTH_GOOGLE_ID) === Boolean(value.AUTH_GOOGLE_SECRET),
    {
      message:
        "AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET must be set together, or both left unset",
      path: ["AUTH_GOOGLE_ID"],
    },
  );

export type ServerEnv = z.infer<typeof serverEnvSchema>;

function loadEnv(): ServerEnv {
  const parsed = serverEnvSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("\n");

    throw new Error(
      `Invalid environment variables:\n${issues}\n\nCopy .env.example to .env and fill in the values.`,
    );
  }

  return parsed.data;
}

export const env = loadEnv();

/** Whether to offer "Continue with Google" at all. */
export const isGoogleAuthConfigured = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);

/**
 * Whether to explain Google's absence instead of hiding it.
 *
 * In production an unconfigured provider is simply not offered — a button
 * that always fails is worse than no button. Locally the opposite is true:
 * silence looks like the feature was never built, so development shows the
 * option greyed out with the two variables it needs.
 */
export const showGoogleSetupHint = !isGoogleAuthConfigured && env.NODE_ENV === "development";

/** Whether outgoing mail can actually be delivered. */
export const isMailConfigured = Boolean(env.SMTP_URL);

/** Whether the digest cron endpoint will accept a request at all. */
export const isCronConfigured = Boolean(env.CRON_SECRET);

/**
 * Whether the optional model pass on Resume Match is available.
 *
 * Both halves, deliberately: the flag is the deployment's intent and the key
 * is the capability, and the schema above already refuses a deployment that
 * sets one without the other. Nothing in the UI offers the button when this
 * is false, so there is no path to a request that cannot succeed.
 */
export const isLlmSuggestionsConfigured =
  env.MATCH_LLM_SUGGESTIONS === "true" && Boolean(env.ANTHROPIC_API_KEY);

/**
 * Whether the optional model pass on job-link import is available.
 *
 * Both halves for the same reason as above: the flag is intent, the key is
 * capability, and the schema refuses one without the other. Import itself
 * does not depend on this — with it false the deterministic reader runs
 * alone, which is the default and works on most job pages.
 */
export const isJobImportLlmConfigured =
  env.JOB_IMPORT_LLM === "true" && Boolean(env.ANTHROPIC_API_KEY);
