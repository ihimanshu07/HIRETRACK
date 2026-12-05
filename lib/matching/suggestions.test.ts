import { describe, expect, it } from "vitest";

import { MAX_SUGGESTIONS } from "./constants";
import { JOB_DESCRIPTIONS, RESUMES, type JobKey, type ResumeKey } from "./fixtures";
import { scoreMatch } from "./score";

const PAIRS = Object.keys(JOB_DESCRIPTIONS).flatMap((job) =>
  Object.keys(RESUMES).map((resume) => [job as JobKey, resume as ResumeKey] as const),
);

function score(job: JobKey, resume: ResumeKey) {
  return scoreMatch({
    jobDescription: JOB_DESCRIPTIONS[job],
    resumeText: RESUMES[resume],
  });
}

describe("buildSuggestions", () => {
  it.each(PAIRS)("%s / %s produces between one and five suggestions", (job, resume) => {
    const { suggestions } = score(job, resume);

    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(MAX_SUGGESTIONS);
  });

  it.each(PAIRS)("%s / %s writes finished sentences, not fragments", (job, resume) => {
    for (const suggestion of score(job, resume).suggestions) {
      expect(suggestion.length).toBeGreaterThan(20);
      expect(suggestion).toMatch(/[.!?]$/);
      // A template that failed to interpolate is the failure mode worth
      // catching: it reads fine to a linter and looks broken to a user.
      expect(suggestion).not.toMatch(/undefined|NaN|\[object|\{\{/);
    }
  });

  it.each(PAIRS)("%s / %s never repeats itself", (job, resume) => {
    const { suggestions } = score(job, resume);

    expect(new Set(suggestions).size).toBe(suggestions.length);
  });

  it("leads with the missing requirements, because they cost the most", () => {
    const [first] = score("platformDevOps", "frontend").suggestions;

    expect(first).toMatch(/^Add /);
    expect(first).toContain("Terraform");
  });

  it("says so plainly when there is nothing to fix", () => {
    const { suggestions } = score("frontendReact", "frontend");

    expect(suggestions).toHaveLength(1);
    expect(suggestions[0]).toContain("covers everything");
  });

  it("explains itself when the job names no technology", () => {
    const { suggestions } = score("careSupervisor", "data");

    expect(suggestions[0]).toContain("does not name any specific tools");
  });

  it("suggests nothing it cannot point at in the breakdown", () => {
    const result = score("platformDevOps", "data");
    const mentioned = result.breakdown.skills.map((skill) => skill.label);
    const named = result.suggestions
      .join(" ")
      .match(/\b(?:Terraform|Kubernetes|Docker|React|Python|Go|Grafana|Prometheus)\b/g);

    for (const label of named ?? []) {
      expect(mentioned).toContain(label);
    }
  });

  it("tells a candidate when the role is simply the wrong one", () => {
    const { suggestions } = score("platformDevOps", "frontend");

    expect(suggestions.join(" ")).toContain("wrong role");
  });

  it("names the underplayed skills when the resume mentions them only once", () => {
    const result = scoreMatch({
      jobDescription:
        "Requirements:\n- Redis. We use Redis heavily. Redis is central to the caching layer.",
      resumeText: "Backend engineer. Used Redis on one project.",
    });

    expect(result.suggestions.join(" ")).toContain("Redis");
    expect(result.suggestions.join(" ")).toMatch(/once/);
  });

  /*
   * The case this catches: a candidate who has done the work but describes
   * it in their own vocabulary rather than the job's. The job ad needs
   * enough prose of its own for the similarity half to have something to
   * miss — a three-line ad shares all its words with any resume naming the
   * same three tools, and scores high similarity for that reason alone.
   */
  it("flags skills that line up when the wording does not", () => {
    const result = scoreMatch({
      jobDescription: [
        "Requirements:",
        "- Kubernetes",
        "- Terraform",
        "- Docker",
        "",
        "You will join the clearing and settlement platform, which reconciles",
        "counterparty positions overnight and publishes margin calls to the",
        "exchange before the open. Familiarity with collateral management,",
        "repo agreements and intraday liquidity reporting is how you will",
        "spend your days.",
      ].join("\n"),
      resumeText:
        "Kubernetes, Terraform and Docker. Previously ran container platforms for a veterinary telemedicine startup: appointment scheduling, prescription fulfilment and clinic onboarding across eleven practices.",
    });

    // The rule's own preconditions: strong skill coverage, weak overlap.
    expect(result.skillScore).toBeGreaterThanOrEqual(0.6);
    expect(result.similarityScore).toBeLessThan(0.25);
    expect(result.suggestions.join(" ")).toContain("wording");
  });

  it("is deterministic", () => {
    expect(score("seniorFullStack", "data").suggestions).toEqual(
      score("seniorFullStack", "data").suggestions,
    );
  });
});
