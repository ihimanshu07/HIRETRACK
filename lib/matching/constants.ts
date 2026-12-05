/**
 * The dials of the scoring engine, in one place.
 *
 * Every number here is a judgement call rather than a derived constant, so
 * each one is written down with the reason it has the value it does. Changing
 * one changes everyone's score, which is why they are not scattered through
 * the code that uses them.
 */

/** Hard cap on a job description, enforced by the API's Zod schema. */
export const MAX_JOB_DESCRIPTION_CHARS = 10_000;

/** Below this there is not enough text to say anything useful. */
export const MIN_JOB_DESCRIPTION_CHARS = 80;

/**
 * The two halves of the score.
 *
 * Skill overlap leads because it is the part a user can act on: "add Docker"
 * is advice, "your prose is 0.41 similar" is not. Similarity is the smaller
 * share because it is the noisier signal — it rewards writing about the job
 * in the job's own words, which matters, but less than actually having done
 * the work.
 */
export const SCORE_WEIGHTS = {
  skill: 0.7,
  similarity: 0.3,
} as const;

/**
 * How much a job description repeating a skill raises its demand.
 *
 * Sublinear and capped: the second mention of Kubernetes says a great deal,
 * the ninth says nothing new. `1 + 0.5 ln(n)`, so one mention is 1.00, two is
 * 1.35, four is 1.69, and the cap bites at eight.
 */
export const REPETITION_COEFFICIENT = 0.5;
export const MAX_REPETITION_FACTOR = 2;

/**
 * How much the job's own framing raises or lowers a skill's demand.
 *
 * A skill under "Requirements" is worth more than the same skill under "Nice
 * to have". Preferred is halved rather than zeroed: a bonus skill still
 * counts for something, and zeroing it would make the two sections
 * indistinguishable from omitting one.
 */
export const EMPHASIS_MULTIPLIER = {
  required: 1.25,
  neutral: 1,
  preferred: 0.5,
} as const;

/** The spec's limit: at most five pieces of advice, most useful first. */
export const MAX_SUGGESTIONS = 5;

/** How many shared terms the explainability panel lists. */
export const TOP_SHARED_TERMS = 12;

/** How many skills a category needs before a total miss is worth reporting. */
export const CATEGORY_GAP_THRESHOLD = 3;
