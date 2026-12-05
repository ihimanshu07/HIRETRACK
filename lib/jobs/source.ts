import type { ApplicationSource } from "@/generated/prisma/enums";

/**
 * Where an application came from, guessed from the link.
 *
 * Only the host is read, never the page. A posting's own text will happily
 * mention LinkedIn six times while living on the company's careers site, so
 * the host is both the more reliable signal and the one that cannot be
 * influenced by the content being imported.
 *
 * The one judgement worth stating: an applicant tracking system — Greenhouse,
 * Lever, Workday and the rest — is recorded as COMPANY_SITE rather than
 * JOB_BOARD. From the user's point of view `acme.greenhouse.io` *is* Acme's
 * application form; nobody browses Greenhouse looking for work.
 */

/** Two-part public suffixes common enough to matter for these hosts. */
const TWO_PART_SUFFIXES = new Set([
  "co.uk", "co.in", "co.jp", "co.nz", "co.za", "co.kr", "co.il", "co.id", "co.th",
  "com.au", "com.br", "com.mx", "com.sg", "com.hk", "com.tr", "com.cn", "com.ph",
  "com.my", "com.ar", "com.co", "com.pk", "com.vn", "com.eg", "com.sa", "com.tw",
  "or.jp", "ne.jp", "gov.uk", "ac.uk", "org.uk",
]);

/**
 * The registrable label — "indeed" from `in.indeed.co.uk`.
 *
 * Not a full public-suffix list, which would be a 15,000-entry dependency to
 * classify a dropdown. The suffixes above cover the hosts below; anything
 * else falls through to a plain `endsWith` check or the default.
 */
export function primaryLabel(hostname: string): string {
  const labels = hostname.toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);

  if (labels.length < 2) {
    return labels[0] ?? "";
  }

  const lastTwo = labels.slice(-2).join(".");

  return TWO_PART_SUFFIXES.has(lastTwo)
    ? (labels[labels.length - 3] ?? "")
    : (labels[labels.length - 2] ?? "");
}

/** Boards a person browses. */
const JOB_BOARDS = new Set([
  "glassdoor", "monster", "dice", "ziprecruiter", "simplyhired", "careerbuilder",
  "naukri", "shine", "foundit", "monsterindia", "instahyre", "cutshort", "hirist",
  "timesjobs", "freshersworld", "iimjobs", "angel", "wellfound", "otta", "builtin",
  "remoteok", "weworkremotely", "remote", "flexjobs", "arc", "turing", "toptal",
  "seek", "reed", "totaljobs", "cvlibrary", "cv-library", "jobsite", "adzuna",
  "jobstreet", "jobsdb", "bayt", "efinancialcareers", "stepstone", "xing",
  "welcometothejungle", "jobbnorge", "jora", "neuvoo", "talent", "upwork",
  "stackoverflow", "ycombinator", "workatastartup", "himalayas", "jobgether",
]);

/** Applicant tracking systems: the company's own form, on someone else's domain. */
const ATS = new Set([
  "greenhouse", "lever", "myworkdayjobs", "myworkdaysite", "workday", "ashbyhq",
  "smartrecruiters", "workable", "breezy", "jazzhr", "applytojob", "icims", "taleo",
  "successfactors", "sapsf", "bamboohr", "recruitee", "teamtailor", "personio",
  "join", "pinpointhq", "rippling", "eightfold", "jobvite", "recruiterbox",
  "zohorecruit", "freshteam", "keka", "darwinbox", "hirevue", "phenompeople",
  "oraclecloud", "avature", "paylocity", "paycom", "ultipro", "adp", "dayforce",
  "tal", "careerpuck", "trakstar", "polymer", "comeet", "manatal", "jobscore",
]);

const RECRUITER_HOSTS = new Set([
  "hays", "randstad", "michaelpage", "roberthalf", "adecco", "manpower",
  "kellyservices", "korn ferry", "kornferry", "harnham", "oliverjames",
]);

export function sourceFromUrl(url: string): ApplicationSource {
  let hostname: string;

  try {
    hostname = new URL(url).hostname.toLowerCase();
  } catch {
    return "OTHER";
  }

  const label = primaryLabel(hostname);

  if (label === "linkedin") {
    return "LINKEDIN";
  }

  if (label === "indeed") {
    return "INDEED";
  }

  if (ATS.has(label)) {
    return "COMPANY_SITE";
  }

  if (JOB_BOARDS.has(label)) {
    return "JOB_BOARD";
  }

  if (RECRUITER_HOSTS.has(label)) {
    return "RECRUITER";
  }

  /*
   * An unrecognised host that someone is importing a job from is, far more
   * often than not, an employer's own careers page. Guessing COMPANY_SITE is
   * right most of the time and wrong in a way that costs one dropdown click;
   * guessing OTHER is never informative.
   */
  return "COMPANY_SITE";
}
