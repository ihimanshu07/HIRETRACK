import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

import { env, isJobImportLlmConfigured } from "@/lib/env";

import {
  JOB_EXTRACTION_SYSTEM_PROMPT,
  JobExtractionSchema,
  buildExtractionMessage,
  cleanExtraction,
} from "./llm-prompt";
import type { ReadPosting } from "./posting";

/**
 * The optional model pass on job-link import.
 *
 * Runs only when a deployment sets JOB_IMPORT_LLM=true with a key, and even
 * then only when `posting.ts` left a field empty — a page with proper
 * schema.org JSON-LD never reaches this code. It cannot fail the import:
 * every path returns a result object, and a failure leaves whatever the
 * deterministic pass found standing on its own.
 *
 * The same two promises the matcher's model pass keeps are kept here:
 * nothing from the page or the user is logged, and failure is not fatal.
 */

/** Haiku 5.5. This is extraction from text that is already in front of it. */
const MODEL = "claude-haiku-5-5";

/**
 * Enough for a full job description copied back verbatim.
 *
 * The description can be 10,000 characters by itself, and thinking tokens
 * count against this ceiling too, so a tight limit here does not save money:
 * it truncates the answer and wastes the whole call.
 */
const MAX_TOKENS = 16_000;

/** Someone is watching a spinner, and the fetch has already cost them time. */
const TIMEOUT_MS = 45_000;
const MAX_RETRIES = 1;

export type JobLlmResult =
  | { ok: true; extraction: ReturnType<typeof cleanExtraction> }
  | { ok: false };

let client: Anthropic | null = null;

/* Built on first use: constructing it at import time would throw on the
 * default deployment, which has the flag off and no key. */
function getClient(): Anthropic {
  client ??= new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    maxRetries: MAX_RETRIES,
    timeout: TIMEOUT_MS,
  });

  return client;
}

export async function extractWithModel({
  url,
  pageText,
  found,
}: {
  url: string;
  pageText: string;
  found: ReadPosting;
}): Promise<JobLlmResult> {
  if (!isJobImportLlmConfigured) {
    return { ok: false };
  }

  try {
    const response = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      /*
       * Server-side fallback. A job advert is benign, but a safety
       * classifier can decline anything, and this text came from a page we
       * do not control. "default" lets the server choose the substitute, so
       * there is no model list here to go stale.
       */
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: {
        // Low: reading fields off a page, not reasoning about them.
        effort: "low",
        format: zodOutputFormat(JobExtractionSchema),
      },
      system: JOB_EXTRACTION_SYSTEM_PROMPT,
      messages: [{ role: "user", content: buildExtractionMessage({ url, pageText, found }) }],
    });

    // Checked before the content is read: on a refusal there is none.
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens") {
      return { ok: false };
    }

    const parsed = response.parsed_output;

    if (!parsed) {
      return { ok: false };
    }

    return { ok: true, extraction: cleanExtraction(parsed) };
  } catch (error) {
    /*
     * Class and status only. Never the page text, never the URL — the URL is
     * something the user chose to look at, which makes it theirs and not
     * ours to write into a log.
     */
    console.error("jobs.llm failed", {
      status: error instanceof Anthropic.APIError ? error.status : undefined,
      error: error instanceof Error ? error.name : "unknown",
    });

    return { ok: false };
  }
}
