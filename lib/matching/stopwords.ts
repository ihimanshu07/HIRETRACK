/**
 * Words that carry no signal when comparing a resume to a job description.
 *
 * Two kinds are in here. The first is ordinary English function words — "the",
 * "and", "with" — which every document has in roughly the same proportion, so
 * they inflate similarity without distinguishing anything.
 *
 * The second kind is the one that actually matters here: job-posting boilerplate.
 * Every job ad on earth contains "candidate", "opportunity", "team", "role",
 * "experience" and "responsibilities", and so does every resume written in
 * response to one. Left in, they are the highest-frequency shared terms in the
 * corpus and they push every pairing toward the same middling similarity. A
 * resume for a chef and a job ad for a database administrator would look
 * related because both say "experience" and "team player".
 *
 * Removing them is what makes the remaining overlap mean something: the terms
 * left standing are the ones specific to this job and this person.
 */
export const STOPWORDS: ReadonlySet<string> = new Set([
  // Articles, conjunctions, prepositions, pronouns.
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and",
  "any", "are", "as", "at", "be", "because", "been", "before", "being", "below",
  "between", "both", "but", "by", "can", "cannot", "could", "did", "do", "does",
  "doing", "down", "during", "each", "few", "for", "from", "further", "had",
  "has", "have", "having", "he", "her", "here", "hers", "herself", "him",
  "himself", "his", "how", "i", "if", "in", "into", "is", "it", "its", "itself",
  "just", "me", "more", "most", "my", "myself", "no", "nor", "not", "now", "of",
  "off", "on", "once", "only", "or", "other", "ought", "our", "ours",
  "ourselves", "out", "over", "own", "same", "she", "should", "so", "some",
  "such", "than", "that", "the", "their", "theirs", "them", "themselves",
  "then", "there", "these", "they", "this", "those", "through", "to", "too",
  "under", "until", "up", "very", "was", "we", "were", "what", "when", "where",
  "which", "while", "who", "whom", "why", "will", "with", "would", "you",
  "your", "yours", "yourself", "yourselves",

  // Job-posting and resume boilerplate: present in every document of both
  // kinds, and therefore evidence of nothing.
  "ability", "able", "across", "applicant", "applicants", "apply", "background",
  "benefits", "candidate", "candidates", "career", "colleagues", "company",
  "culture", "demonstrated", "description", "desirable", "duties", "employee",
  "employer", "employment", "environment", "equal", "etc", "excellent",
  "experience", "experienced", "expertise", "familiar", "familiarity", "great",
  "group", "help", "hiring", "including", "job", "join", "knowledge", "level",
  "like", "looking", "love", "minimum", "must", "need", "opportunity",
  "organisation", "organization", "passionate", "people", "plus", "position",
  "preferred", "proficiency", "proficient", "qualifications", "quality",
  "related", "relevant", "requirement", "requirements", "required", "responsibilities",
  "responsibility", "responsible", "role", "salary", "seeking", "skill",
  "skills", "someone", "stack", "strong", "team", "teams", "title", "understanding",
  "us", "using", "various", "well", "work", "working", "world", "years",
]);

/**
 * Whether a token counts toward similarity.
 *
 * Single characters are dropped except `c` and `r`, which are language names.
 * A bare number is dropped — "5" in "5 years" is not a shared idea — but
 * alphanumerics like `s3` and `ec2` survive.
 */
export function isMeaningfulTerm(token: string): boolean {
  if (STOPWORDS.has(token)) {
    return false;
  }

  if (token.length === 1) {
    return token === "c" || token === "r";
  }

  return !/^\d+$/.test(token);
}
