/**
 * The dials of job-link import, in one place.
 *
 * Every limit here exists because the thing being read is a URL a user
 * typed, fetched by our server. That makes this the one feature in HireTrack
 * where the application is the one making an outbound request, so each
 * number below is a bound on what a hostile or merely enormous page can
 * cost us.
 */

/** Only these two. A job posting is not served on port 9000. */
export const ALLOWED_PORTS = new Set(["", "80", "443"]);

/**
 * How long to wait for the page.
 *
 * Someone is watching a spinner, and a job board that has not answered in
 * fifteen seconds is not about to. Shorter than the model timeout because
 * this is one plain GET, not a generation.
 */
export const FETCH_TIMEOUT_MS = 15_000;

/**
 * How much of the response to read.
 *
 * Enforced while streaming rather than by trusting Content-Length, which a
 * server can lie about or omit. 2 MiB is several times the largest real job
 * page and small enough that a decompression bomb cannot exhaust memory.
 */
export const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

/**
 * How many redirects to follow.
 *
 * Followed by hand rather than by `fetch`, because every hop has to be
 * re-checked against the address rules: a public URL that 302s to
 * 169.254.169.254 is the whole SSRF attack, and `redirect: "follow"` would
 * take it.
 */
export const MAX_REDIRECTS = 5;

/**
 * What we say we are.
 *
 * A generic, honest client string. Deliberately carries no user identity —
 * nothing about the person doing the import leaves this server.
 */
export const USER_AGENT = "HireTrack/1.0 (+job-link-import)";

/** Hard cap on the extracted description, matching the matcher's own limit. */
export { MAX_JOB_DESCRIPTION_CHARS } from "@/lib/matching/constants";

/**
 * Below this a description is not worth prefilling at all.
 *
 * Low on purpose: a short extraction is still worth putting in the form,
 * where the user can paste the rest themselves. It only has to clear the
 * matcher's own 80-character floor to be scored.
 */
export const MIN_DESCRIPTION_CHARS_TO_KEEP = 40;

/**
 * How much text, on its own, makes a page a job posting.
 *
 * Needed because "did we read a description?" and "was that page a posting?"
 * are different questions. `https://example.com/` yields 156 perfectly good
 * characters and a title, and importing it as a job called "Example Domain"
 * is worse than refusing: the user pasted the wrong link and wants to be
 * told so.
 *
 * 400 characters is about sixty words. Every real posting clears it without
 * trying, and a page that does not is either not a posting or is one whose
 * text we failed to find — and both of those are answered by the same
 * message, which says to paste the description in by hand.
 *
 * A publisher's own `JobPosting` markup overrides this: if the page says it
 * is a posting in a typed field, a terse description is still a description.
 */
export const MIN_DESCRIPTION_CHARS_TO_TRUST = 400;
