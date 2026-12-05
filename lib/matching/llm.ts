import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";

import { env, isLlmSuggestionsConfigured } from "@/lib/env";

import { MAX_SUGGESTIONS } from "./constants";
import {
  MAX_SUGGESTION_CHARS,
  SUGGESTIONS_SYSTEM_PROMPT,
  buildSuggestionsMessage,
  cleanSuggestions,
} from "./llm-prompt";
import type { MatchBreakdown } from "./types";

/**
 * The optional model pass.
 *
 * Phase 6 of Resume Match, and the only part of the feature that leaves this
 * server. It is off unless a deployment sets MATCH_LLM_SUGGESTIONS=true and
 * provides a key, and even then it runs only when the user presses a button
 * on a result that already exists. The score, the skill findings and the
 * default advice never involve a model.
 *
 * Two promises are kept here that are easy to break:
 *
 *   - Nothing sensitive is logged. Failures record the error's class and the
 *     ids involved. The job description, the resume and the model's output
 *     are never written to the console, exactly as in Phase 2.
 *   - Failure is not fatal. Every path returns a result object rather than
 *     throwing, so a rate limit or a dropped connection leaves the stored
 *     rule-based advice in place and tells the user what happened.
 */

/** Opus 5.5. Chosen for the quality of the writing; the task is short. */
const MODEL = "claude-opus-5-5";

/**
 * Enough for adaptive thinking plus five sentences.
 *
 * Thinking tokens count against this, so a tight ceiling here does not save
 * money — it truncates mid-answer and wastes the whole call.
 */
const MAX_TOKENS = 8_000;

/**
 * A minute, and one retry.
 *
 * Someone is watching a spinner. The SDK's ten-minute default is right for a
 * batch job and wrong for a button: better to fail and say so than to hold
 * the request open past the point where anyone is still waiting.
 */
const TIMEOUT_MS = 60_000;
const MAX_RETRIES = 1;

/** What the model must return. Anything else fails the parse and falls back. */
const SuggestionsSchema = z.object({
  suggestions: z
    .array(z.string().min(1).max(MAX_SUGGESTION_CHARS))
    .min(1)
    .max(MAX_SUGGESTIONS),
});

export type LlmFailure =
  | "disabled"
  | "auth"
  | "rate-limit"
  | "refused"
  | "unusable"
  | "network"
  | "api";

export type LlmSuggestionsResult =
  | { ok: true; suggestions: string[] }
  | { ok: false; failure: LlmFailure };

/**
 * What to tell the user.
 *
 * One sentence each, naming what actually failed — "something went wrong"
 * tells a person nothing about whether to try again. Each ends by saying the
 * advice is unchanged, because the message appears directly beneath a list
 * the reader has just been looking at and the first question is whether it
 * is still the same list.
 */
export const LLM_FAILURE_MESSAGES: Record<LlmFailure, string> = {
  disabled: "AI suggestions are not enabled on this deployment.",
  auth: "This deployment’s API key was rejected. The advice above is unchanged.",
  "rate-limit": "The AI service is rate limiting right now. Try again in a minute — the advice above is unchanged.",
  refused: "The model declined to answer for this job description. The advice above is unchanged.",
  unusable: "The model’s answer could not be read. The advice above is unchanged.",
  network: "The AI service could not be reached. The advice above is unchanged.",
  api: "The AI service returned an error. The advice above is unchanged.",
};

/*
 * One client, built on first use.
 *
 * Constructing it at import time would throw on a deployment with the flag
 * off and no key — which is the default, and must not break the module for
 * everything else that imports it.
 */
let client: Anthropic | null = null;

function getClient(): Anthropic {
  client ??= new Anthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    maxRetries: MAX_RETRIES,
    timeout: TIMEOUT_MS,
  });

  return client;
}

/** Map an SDK error onto one of our reasons, most specific first. */
function classify(error: unknown): LlmFailure {
  if (error instanceof Anthropic.AuthenticationError) {
    return "auth";
  }

  if (error instanceof Anthropic.RateLimitError) {
    return "rate-limit";
  }

  if (error instanceof Anthropic.APIConnectionError) {
    return "network";
  }

  if (error instanceof Anthropic.APIError) {
    return "api";
  }

  return "api";
}

export async function generateLlmSuggestions({
  jobDescription,
  resumeText,
  breakdown,
  score,
  ruleSuggestions,
}: {
  jobDescription: string;
  resumeText: string;
  breakdown: MatchBreakdown;
  score: number;
  ruleSuggestions: string[];
}): Promise<LlmSuggestionsResult> {
  if (!isLlmSuggestionsConfigured) {
    return { ok: false, failure: "disabled" };
  }

  try {
    const response = await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      /*
       * Server-side fallback. A resume and a job advert are benign, but a
       * safety classifier can decline anything, and a declined request with
       * no fallback simply stops. "default" lets the server pick the
       * substitute model, so there is no list here to go stale.
       */
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: {
        // Low: the findings are already computed, so this is a writing task.
        effort: "low",
        format: zodOutputFormat(SuggestionsSchema),
      },
      system: SUGGESTIONS_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: buildSuggestionsMessage({
            jobDescription,
            resumeText,
            breakdown,
            score,
            ruleSuggestions,
          }),
        },
      ],
    });

    // Checked before the content is read: on a refusal there is none.
    if (response.stop_reason === "refusal") {
      return { ok: false, failure: "refused" };
    }

    /*
     * Truncation would leave a half-written final suggestion. The structured
     * output would fail to parse in that case anyway, but saying so
     * explicitly keeps the reason accurate rather than "unreadable".
     */
    if (response.stop_reason === "max_tokens") {
      return { ok: false, failure: "unusable" };
    }

    const suggestions = cleanSuggestions(response.parsed_output?.suggestions ?? []);

    if (suggestions.length === 0) {
      return { ok: false, failure: "unusable" };
    }

    return { ok: true, suggestions };
  } catch (error) {
    const failure = classify(error);

    // Class and status only. Never the prompt, never the answer.
    console.error("match.llm failed", {
      failure,
      status: error instanceof Anthropic.APIError ? error.status : undefined,
      error: error instanceof Error ? error.name : "unknown",
    });

    return { ok: false, failure };
  }
}
