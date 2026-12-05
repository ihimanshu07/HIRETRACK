import { tokenise } from "@/lib/text/normalise";

import { TOP_SHARED_TERMS } from "./constants";
import { isMeaningfulTerm } from "./stopwords";

/**
 * TF-IDF cosine similarity between a job description and a resume.
 *
 * This is the 30% of the score that the skills taxonomy cannot see. The
 * taxonomy knows 305 named technologies; it does not know "insurance claims",
 * "FDA submissions" or "multi-tenant billing", and those are often the words
 * that decide whether a resume is relevant. Comparing the full texts catches
 * the vocabulary of the domain, not just the tooling.
 *
 * ## The two-document caveat, stated plainly
 *
 * IDF normally means "how rare is this term across a large corpus". Here the
 * corpus is two documents, because two documents are all we have: a user's
 * resume and the job they are looking at. With N = 2 the smoothed IDF takes
 * exactly two values — about 1.405 for a term in one document, 1.0 for a term
 * in both — so it is a mild penalty on shared terms rather than a real measure
 * of rarity.
 *
 * That sounds backwards, and it is worth being precise about why it is not.
 * Only shared terms contribute to the cosine's numerator at all; terms unique
 * to one side contribute nothing but still enlarge that side's magnitude. So
 * the score still rises with overlap and falls with padding, which is the
 * behaviour we want. What the degenerate IDF costs us is the ability to say
 * "this shared term is rarer, so it counts for more" — every shared term is
 * weighted alike. The stopword list in `stopwords.ts` is what compensates:
 * it removes by hand the common terms a real corpus would have down-weighted.
 *
 * The honest summary is that this component measures shared vocabulary with
 * boilerplate stripped out, and it is worth 30% rather than more because of
 * exactly that limitation.
 *
 * ## What the numbers look like
 *
 * Real pairs of documents do not score near 1. Measured against the test
 * corpus in `fixtures.ts`, a resume written for the job lands around
 * 0.25–0.30, and a resume for an unrelated job around 0.005–0.05. A score
 * near 1 would mean the resume is a copy of the job ad.
 *
 * The gap between those two bands is what the component is for: it separates
 * cleanly, which is all a 30% term needs to do. But the absolute numbers are
 * low, and that is why the headline score has a practical ceiling in the
 * low 80s — perfect skill coverage contributes 70, and this contributes
 * roughly 8 of its 30 even when the match is excellent. The UI must present
 * the two halves separately rather than implying 100 is on the table.
 */

/** A term present in both documents, with what it contributed to the score. */
export type SharedTerm = {
  term: string;
  /** This term's share of the cosine. All contributions sum to `score`. */
  contribution: number;
  jobCount: number;
  resumeCount: number;
};

export type SimilarityResult = {
  /** 0–1. */
  score: number;
  /** The biggest contributors, longest first, capped for display. */
  sharedTerms: SharedTerm[];
  /** How many distinct meaningful terms each side had. */
  jobTermCount: number;
  resumeTermCount: number;
  /** How many distinct terms the two had in common. */
  sharedTermCount: number;
};

/** Distinct meaningful terms and how often each occurs. */
export function termCounts(text: string): Map<string, number> {
  const counts = new Map<string, number>();

  for (const token of tokenise(text)) {
    if (!isMeaningfulTerm(token)) {
      continue;
    }

    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return counts;
}

/**
 * Sublinear term frequency: `1 + ln(count)`.
 *
 * A resume that says "python" nine times is not nine times more about Python
 * than one that says it once. Raw counts let a single repeated word dominate
 * a vector; the log flattens that without discarding the signal.
 */
function sublinearTf(count: number): number {
  return 1 + Math.log(count);
}

/**
 * Smoothed inverse document frequency over the two-document corpus.
 *
 * `ln((N + 1) / (df + 1)) + 1`, the same form scikit-learn uses. The `+1`s
 * keep it finite and the trailing `+1` keeps every weight positive, so a term
 * in both documents is down-weighted rather than erased.
 */
function idf(documentFrequency: number, documentCount: number): number {
  return Math.log((documentCount + 1) / (documentFrequency + 1)) + 1;
}

/** L2 norm of a weight map. */
function magnitude(weights: Map<string, number>): number {
  let total = 0;

  for (const weight of weights.values()) {
    total += weight * weight;
  }

  return Math.sqrt(total);
}

/**
 * Cosine similarity of the two texts' TF-IDF vectors.
 *
 * Returns the contributions as well as the score, because a number a user
 * cannot interrogate is a number they have no reason to believe. Each shared
 * term's contribution is its exact term in the dot product after
 * normalisation, so the listed contributions sum to the score — a property
 * the tests assert rather than assume.
 */
export function similarity(jobDescription: string, resumeText: string): SimilarityResult {
  const jobCounts = termCounts(jobDescription);
  const resumeCounts = termCounts(resumeText);

  // Document frequency across the corpus of exactly these two documents.
  const documentFrequency = new Map<string, number>();

  for (const term of jobCounts.keys()) {
    documentFrequency.set(term, 1);
  }

  for (const term of resumeCounts.keys()) {
    documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
  }

  const jobWeights = new Map<string, number>();
  const resumeWeights = new Map<string, number>();

  for (const [term, count] of jobCounts) {
    jobWeights.set(term, sublinearTf(count) * idf(documentFrequency.get(term) ?? 1, 2));
  }

  for (const [term, count] of resumeCounts) {
    resumeWeights.set(term, sublinearTf(count) * idf(documentFrequency.get(term) ?? 1, 2));
  }

  const jobMagnitude = magnitude(jobWeights);
  const resumeMagnitude = magnitude(resumeWeights);

  // An empty document is similar to nothing, including another empty one.
  if (jobMagnitude === 0 || resumeMagnitude === 0) {
    return {
      score: 0,
      sharedTerms: [],
      jobTermCount: jobCounts.size,
      resumeTermCount: resumeCounts.size,
      sharedTermCount: 0,
    };
  }

  const contributions: SharedTerm[] = [];
  let score = 0;

  for (const [term, jobWeight] of jobWeights) {
    const resumeWeight = resumeWeights.get(term);

    if (resumeWeight === undefined) {
      continue;
    }

    const contribution = (jobWeight / jobMagnitude) * (resumeWeight / resumeMagnitude);

    score += contribution;
    contributions.push({
      term,
      contribution,
      jobCount: jobCounts.get(term) ?? 0,
      resumeCount: resumeCounts.get(term) ?? 0,
    });
  }

  // Ties broken alphabetically so the output is stable across runs.
  contributions.sort(
    (left, right) => right.contribution - left.contribution || left.term.localeCompare(right.term),
  );

  return {
    // Floating-point addition can drift a hair past 1 on identical documents.
    score: Math.min(1, score),
    sharedTerms: contributions.slice(0, TOP_SHARED_TERMS),
    jobTermCount: jobCounts.size,
    resumeTermCount: resumeCounts.size,
    sharedTermCount: contributions.length,
  };
}
