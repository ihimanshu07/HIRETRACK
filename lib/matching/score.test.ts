import { describe, expect, it } from "vitest";

import { SCORE_WEIGHTS } from "./constants";
import {
  CARE_SUPERVISOR_JD,
  DATA_ANALYST_JD,
  DATA_RESUME,
  FRONTEND_REACT_JD,
  FRONTEND_RESUME,
  JOB_DESCRIPTIONS,
  PLATFORM_DEVOPS_JD,
  RESUMES,
  SENIOR_FULLSTACK_JD,
  type JobKey,
  type ResumeKey,
} from "./fixtures";
import { repetitionFactor, scoreMatch } from "./score";

/** Every job crossed with every resume: the ten pairs under test. */
const PAIRS = Object.keys(JOB_DESCRIPTIONS).flatMap((job) =>
  Object.keys(RESUMES).map((resume) => [job as JobKey, resume as ResumeKey] as const),
);

function score(job: JobKey, resume: ResumeKey) {
  return scoreMatch({
    jobDescription: JOB_DESCRIPTIONS[job],
    resumeText: RESUMES[resume],
  });
}

describe("repetitionFactor", () => {
  it("is 1 for a single mention", () => {
    expect(repetitionFactor(0)).toBe(1);
    expect(repetitionFactor(1)).toBe(1);
  });

  it("rises with repetition, sublinearly", () => {
    const two = repetitionFactor(2);
    const four = repetitionFactor(4);
    const eight = repetitionFactor(8);

    expect(two).toBeGreaterThan(1);
    expect(four).toBeGreaterThan(two);
    expect(four - two).toBeLessThan(two - 1 + 0.001);
    expect(eight - four).toBeLessThan(four - two + 0.001);
  });

  it("is capped, so one word repeated cannot dominate a job description", () => {
    expect(repetitionFactor(1000)).toBe(2);
    expect(repetitionFactor(100_000)).toBe(2);
  });
});

describe("scoreMatch: the score is in range and self-consistent", () => {
  it.each(PAIRS)("%s / %s stays within 0 and 100", (job, resume) => {
    const result = score(job, resume);

    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(Number.isInteger(result.score)).toBe(true);
    expect(result.skillScore).toBeGreaterThanOrEqual(0);
    expect(result.skillScore).toBeLessThanOrEqual(1);
    expect(result.similarityScore).toBeGreaterThanOrEqual(0);
    expect(result.similarityScore).toBeLessThanOrEqual(1);
  });

  /*
   * The spec's headline requirement: show how the score was calculated.
   *
   * This asserts the published formula actually produces the published
   * number. If someone later adds a fudge factor, a curve or a floor, this
   * test fails — which is the point. The number on screen must be the one
   * the breakdown explains.
   */
  it.each(PAIRS)("%s / %s can be recomputed from its own breakdown", (job, resume) => {
    const result = score(job, resume);
    const { skill, similarity, weights } = result.breakdown;

    const recomputedSkill = skill.available === 0 ? 0 : skill.earned / skill.available;

    expect(recomputedSkill).toBeCloseTo(result.skillScore, 12);
    expect(similarity.score).toBeCloseTo(result.similarityScore, 12);

    const recomputedScore = Math.round(
      (recomputedSkill * weights.skill + similarity.score * weights.similarity) * 100,
    );

    expect(recomputedScore).toBe(result.score);
  });

  it.each(PAIRS)("%s / %s accounts for every skill exactly once", (job, resume) => {
    const result = score(job, resume);

    expect(result.matchedSkills.length + result.missingSkills.length).toBe(
      result.breakdown.skills.length,
    );
    expect(result.breakdown.skill.matchedCount).toBe(result.matchedSkills.length);
    expect(result.breakdown.skill.missingCount).toBe(result.missingSkills.length);
    expect(new Set(result.matchedSkills).size).toBe(result.matchedSkills.length);

    const overlap = result.matchedSkills.filter((id) => result.missingSkills.includes(id));

    expect(overlap).toEqual([]);
  });

  it("uses the documented 70/30 split whenever the job names skills", () => {
    const result = score("frontendReact", "frontend");

    expect(result.breakdown.weights).toEqual({
      skill: SCORE_WEIGHTS.skill,
      similarity: SCORE_WEIGHTS.similarity,
    });
  });
});

describe("scoreMatch: it ranks the right resume first", () => {
  it("puts the frontend resume ahead for the React role", () => {
    expect(score("frontendReact", "frontend").score).toBeGreaterThan(
      score("frontendReact", "data").score,
    );
  });

  it("puts the data resume ahead for the analyst role", () => {
    expect(score("dataAnalyst", "data").score).toBeGreaterThan(
      score("dataAnalyst", "frontend").score,
    );
  });

  /*
   * The property that actually matters to a user: a resume written for the
   * job must beat the same resume held up against a job it was not written
   * for. A matcher that fails this is worse than no matcher, because it
   * sends people to apply for the wrong roles.
   */
  it("scores each resume higher on its own job than on any other", () => {
    const frontendOwn = score("frontendReact", "frontend").score;
    const dataOwn = score("dataAnalyst", "data").score;

    for (const job of Object.keys(JOB_DESCRIPTIONS) as JobKey[]) {
      if (job !== "frontendReact") {
        expect(score(job, "frontend").score).toBeLessThan(frontendOwn);
      }

      if (job !== "dataAnalyst") {
        expect(score(job, "data").score).toBeLessThan(dataOwn);
      }
    }
  });

  it("separates a good match from a bad one by a wide margin", () => {
    expect(score("frontendReact", "frontend").score).toBeGreaterThan(60);
    expect(score("dataAnalyst", "data").score).toBeGreaterThan(60);
    expect(score("frontendReact", "data").score).toBeLessThan(20);
    expect(score("dataAnalyst", "frontend").score).toBeLessThan(20);
  });

  it("gives a partial score for a role each resume half-covers", () => {
    const frontend = score("seniorFullStack", "frontend");

    expect(frontend.matchedSkills.length).toBeGreaterThan(0);
    expect(frontend.missingSkills.length).toBeGreaterThan(0);
    expect(frontend.score).toBeGreaterThan(score("platformDevOps", "frontend").score);
    expect(frontend.score).toBeLessThan(score("frontendReact", "frontend").score);
  });
});

describe("scoreMatch: weighting reflects how the job asks", () => {
  it("costs more to miss a required skill than an optional one", () => {
    const base = ["Engineer", "", "Requirements:", "- Docker", "", "Nice to have:", "- Redis"].join(
      "\n",
    );

    const hasRequired = scoreMatch({ jobDescription: base, resumeText: "I use Docker daily." });
    const hasOptional = scoreMatch({ jobDescription: base, resumeText: "I use Redis daily." });

    expect(hasRequired.skillScore).toBeGreaterThan(hasOptional.skillScore);
  });

  it("weighs a repeated skill above a skill mentioned once", () => {
    const job = "We need Docker. Docker is central. Docker every day. Some Redis too.";

    const withDocker = scoreMatch({ jobDescription: job, resumeText: "Docker." });
    const withRedis = scoreMatch({ jobDescription: job, resumeText: "Redis." });

    expect(withDocker.skillScore).toBeGreaterThan(withRedis.skillScore);
  });

  it("weighs an informative skill above a generic one", () => {
    const job = "Requirements:\n- Kubernetes\n- Communication";

    const withKubernetes = scoreMatch({ jobDescription: job, resumeText: "Kubernetes." });
    const withCommunication = scoreMatch({ jobDescription: job, resumeText: "Communication." });

    expect(withKubernetes.skillScore).toBeGreaterThan(withCommunication.skillScore);
  });

  it("records the three factors that produced each weight", () => {
    const result = score("platformDevOps", "frontend");
    const terraform = result.breakdown.skills.find((skill) => skill.id === "terraform");

    expect(terraform).toBeDefined();
    expect(terraform?.emphasis).toBe("required");
    expect(terraform?.jobMentions).toBeGreaterThanOrEqual(2);
    expect(terraform?.weight).toBeCloseTo(
      (terraform?.factors.intrinsic ?? 0) *
        (terraform?.factors.repetition ?? 0) *
        (terraform?.factors.emphasis ?? 0),
      12,
    );
  });

  it("orders skills by the demand they carry", () => {
    const { skills } = score("platformDevOps", "frontend").breakdown;

    for (let index = 1; index < skills.length; index += 1) {
      expect(skills[index - 1].weight).toBeGreaterThanOrEqual(skills[index].weight);
    }
  });
});

describe("scoreMatch: edge cases", () => {
  /*
   * A job description with no recognisable technology must not score every
   * resume at zero skill overlap. There is no overlap to measure, so the
   * weight moves wholly to similarity and the breakdown says why.
   */
  it("falls back to similarity alone when the job names no known skill", () => {
    const result = scoreMatch({
      jobDescription: CARE_SUPERVISOR_JD,
      resumeText: DATA_RESUME,
    });

    expect(result.breakdown.skillsUnavailable).toBe(true);
    expect(result.breakdown.weights).toEqual({ skill: 0, similarity: 1 });
    expect(result.breakdown.skills).toEqual([]);
    expect(result.score).toBe(Math.round(result.similarityScore * 100));
  });

  it("scores an empty resume at zero without throwing", () => {
    const result = scoreMatch({ jobDescription: FRONTEND_REACT_JD, resumeText: "" });

    expect(result.score).toBe(0);
    expect(result.skillScore).toBe(0);
    expect(result.matchedSkills).toEqual([]);
    expect(result.missingSkills.length).toBeGreaterThan(0);
  });

  it("scores an empty job description without throwing", () => {
    const result = scoreMatch({ jobDescription: "", resumeText: FRONTEND_RESUME });

    expect(result.score).toBe(0);
    expect(result.breakdown.skillsUnavailable).toBe(true);
  });

  it("handles a job description that is one word", () => {
    const result = scoreMatch({ jobDescription: "Kubernetes", resumeText: FRONTEND_RESUME });

    expect(result.breakdown.skills).toHaveLength(1);
    expect(result.missingSkills).toEqual(["kubernetes"]);
  });

  it("lists what the resume brings that the job never asked for", () => {
    const result = score("careSupervisor", "data");

    expect(result.breakdown.unusedSkills.length).toBeGreaterThan(5);
    expect(result.breakdown.unusedSkills.map((skill) => skill.id)).toContain("sql");
  });

  it("matches across spelling variants, which is the taxonomy's whole job", () => {
    const result = scoreMatch({
      jobDescription: "Requirements:\n- PostgreSQL\n- Node.js\n- Amazon Web Services",
      resumeText: "I work with postgres, nodejs and AWS.",
    });

    expect(result.missingSkills).toEqual([]);
    expect(result.skillScore).toBe(1);
  });
});

describe("scoreMatch: determinism", () => {
  /*
   * The engine is pure, and the stored result must stay stable: a user who
   * reloads a match has to see the number they saw before. Sorting by a
   * float with alphabetical tie-breaking is the part most likely to drift,
   * so the comparison is on the whole serialised object.
   */
  it.each(PAIRS)("%s / %s returns an identical result every time", (job, resume) => {
    const first = score(job, resume);
    const second = score(job, resume);

    expect(JSON.stringify(second)).toBe(JSON.stringify(first));
  });

  it("produces a breakdown that survives a round trip through JSON", () => {
    const result = score("frontendReact", "frontend");
    const roundTripped = JSON.parse(JSON.stringify(result.breakdown));

    expect(roundTripped).toEqual(result.breakdown);
  });

  it("ignores leading and trailing whitespace differences", () => {
    const plain = scoreMatch({ jobDescription: DATA_ANALYST_JD, resumeText: DATA_RESUME });
    const padded = scoreMatch({
      jobDescription: `\n\n  ${DATA_ANALYST_JD}  \n\n`,
      resumeText: `\n${DATA_RESUME}\n`,
    });

    expect(padded.score).toBe(plain.score);
  });

  it("is unaffected by the case the documents are written in", () => {
    const normal = scoreMatch({
      jobDescription: SENIOR_FULLSTACK_JD,
      resumeText: FRONTEND_RESUME,
    });
    const shouted = scoreMatch({
      jobDescription: SENIOR_FULLSTACK_JD,
      resumeText: FRONTEND_RESUME.toUpperCase(),
    });

    // Skill extraction is case-insensitive, so the skill half must not move.
    expect(shouted.skillScore).toBeCloseTo(normal.skillScore, 12);
  });

  it("does not depend on the platform's line endings", () => {
    const unix = scoreMatch({ jobDescription: PLATFORM_DEVOPS_JD, resumeText: DATA_RESUME });
    const windows = scoreMatch({
      jobDescription: PLATFORM_DEVOPS_JD.replace(/\n/g, "\r\n"),
      resumeText: DATA_RESUME.replace(/\n/g, "\r\n"),
    });

    expect(windows.score).toBe(unix.score);
    expect(windows.matchedSkills).toEqual(unix.matchedSkills);
  });
});
