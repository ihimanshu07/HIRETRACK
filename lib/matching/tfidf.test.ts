import { describe, expect, it } from "vitest";

import { TOP_SHARED_TERMS } from "./constants";
import { DATA_ANALYST_JD, DATA_RESUME, FRONTEND_RESUME } from "./fixtures";
import { isMeaningfulTerm } from "./stopwords";
import { similarity, termCounts } from "./tfidf";

describe("termCounts", () => {
  it("counts distinct meaningful terms", () => {
    const counts = termCounts("Kubernetes and Docker and Kubernetes");

    expect(counts.get("kubernetes")).toBe(2);
    expect(counts.get("docker")).toBe(1);
  });

  it("drops stopwords and job-ad boilerplate", () => {
    const counts = termCounts("The ideal candidate has experience working with our team");

    // "ideal" and "has" survive; the boilerplate does not.
    expect(counts.has("candidate")).toBe(false);
    expect(counts.has("experience")).toBe(false);
    expect(counts.has("team")).toBe(false);
    expect(counts.has("working")).toBe(false);
    expect(counts.has("the")).toBe(false);
  });

  it("keeps short technology names that look like noise", () => {
    const counts = termCounts("We run S3, EC2 and R on AWS");

    expect(counts.has("s3")).toBe(true);
    expect(counts.has("ec2")).toBe(true);
    expect(counts.has("r")).toBe(true);
  });

  it("drops bare numbers but not alphanumerics", () => {
    expect(isMeaningfulTerm("2019")).toBe(false);
    expect(isMeaningfulTerm("ec2")).toBe(true);
    expect(isMeaningfulTerm("x")).toBe(false);
    expect(isMeaningfulTerm("c")).toBe(true);
  });
});

describe("similarity", () => {
  it("scores a document against itself at 1", () => {
    expect(similarity(DATA_RESUME, DATA_RESUME).score).toBeCloseTo(1, 10);
  });

  it("scores documents with no shared vocabulary at 0", () => {
    const result = similarity("kubernetes terraform helm", "ophthalmology radiology oncology");

    expect(result.score).toBe(0);
    expect(result.sharedTerms).toHaveLength(0);
  });

  it("returns 0 for an empty document rather than dividing by zero", () => {
    expect(similarity("", DATA_RESUME).score).toBe(0);
    expect(similarity(DATA_RESUME, "").score).toBe(0);
    expect(similarity("", "").score).toBe(0);
  });

  it("returns 0 when a document is nothing but stopwords", () => {
    expect(similarity("the and with of", DATA_RESUME).score).toBe(0);
  });

  it("is symmetric", () => {
    const forward = similarity(DATA_ANALYST_JD, DATA_RESUME).score;
    const backward = similarity(DATA_RESUME, DATA_ANALYST_JD).score;

    expect(forward).toBeCloseTo(backward, 12);
  });

  /*
   * The explainability invariant.
   *
   * Every shared term's reported contribution is its exact term in the dot
   * product, so the contributions must add up to the score. If this ever
   * fails, the panel in the UI is showing working that does not reach the
   * answer, which is worse than showing nothing.
   */
  it("reports contributions that sum to the score", () => {
    // A small pair, so the shared-term list is complete rather than capped
    // for display and the sum is a real reconstruction of the score.
    const result = similarity(
      "python sql tableau dashboards warehouse",
      "python sql tableau reporting postgres",
    );

    expect(result.sharedTermCount).toBe(result.sharedTerms.length);
    expect(result.sharedTermCount).toBeGreaterThan(0);

    const summed = result.sharedTerms.reduce((total, term) => total + term.contribution, 0);

    expect(summed).toBeCloseTo(result.score, 10);
  });

  it("ranks shared terms by contribution, descending", () => {
    const { sharedTerms } = similarity(DATA_ANALYST_JD, DATA_RESUME);

    for (let index = 1; index < sharedTerms.length; index += 1) {
      expect(sharedTerms[index - 1].contribution).toBeGreaterThanOrEqual(
        sharedTerms[index].contribution,
      );
    }
  });

  it("caps the reported terms for display without affecting the score", () => {
    const result = similarity(DATA_ANALYST_JD, DATA_RESUME);

    expect(result.sharedTerms.length).toBeLessThanOrEqual(TOP_SHARED_TERMS);
    expect(result.sharedTermCount).toBeGreaterThan(result.sharedTerms.length);
  });

  it("separates a relevant resume from an irrelevant one by a wide margin", () => {
    const relevant = similarity(DATA_ANALYST_JD, DATA_RESUME).score;
    const irrelevant = similarity(DATA_ANALYST_JD, FRONTEND_RESUME).score;

    expect(relevant).toBeGreaterThan(irrelevant * 4);
  });

  /*
   * Padding a resume with repetitions of a word the job uses is the oldest
   * trick there is. Sublinear term frequency is what blunts it: the ninth
   * "python" must be worth far less than the second.
   */
  it("gives diminishing returns to a repeated term", () => {
    const job = "python python data pipeline";
    const once = similarity(job, "python").score;
    const thrice = similarity(job, "python python python").score;
    const thirtyTimes = similarity(job, "python ".repeat(30)).score;

    expect(thrice).toBeGreaterThanOrEqual(once);
    // The jump from 3 to 30 must be smaller than the jump from 1 to 3.
    expect(thirtyTimes - thrice).toBeLessThan(thrice - once + 0.01);
  });

  it("does not let an unrelated wall of text raise the score", () => {
    const honest = similarity(DATA_ANALYST_JD, DATA_RESUME).score;
    const padded = similarity(
      DATA_ANALYST_JD,
      `${DATA_RESUME}\n${"lorem ipsum dolor consectetur adipiscing ".repeat(200)}`,
    ).score;

    expect(padded).toBeLessThan(honest);
  });
});
