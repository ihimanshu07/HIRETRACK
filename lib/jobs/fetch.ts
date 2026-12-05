import "server-only";

import { lookup } from "node:dns/promises";

import {
  FETCH_TIMEOUT_MS,
  MAX_REDIRECTS,
  MAX_RESPONSE_BYTES,
  USER_AGENT,
} from "./constants";
import { isObviouslyLocalHostname, isPublicAddress, normaliseJobUrl } from "./url";

/**
 * The outbound request.
 *
 * Isolated in its own `server-only` module so that the rules below live in
 * exactly one place and nothing else in the app can make this request
 * without them. The rules, in order of how much they matter:
 *
 *   1. Every address the host resolves to must be public (`lib/jobs/url.ts`).
 *      All of them, not the first — a host that answers with one public and
 *      one loopback address would otherwise be a coin toss.
 *   2. Redirects are followed by hand, and each hop is checked again from
 *      scratch. `redirect: "follow"` would happily walk a public URL to
 *      169.254.169.254, which is the entire attack.
 *   3. The body is read with a running byte count and abandoned at the cap,
 *      rather than trusting Content-Length.
 *   4. Nothing about the user is sent. No cookies, no referrer, no identity
 *      in the agent string.
 *
 * One residual weakness is worth naming rather than hiding: between the
 * moment the addresses are validated and the moment the socket is opened,
 * the DNS answer could change (a rebinding attack). Closing that window
 * properly means pinning the connection to the validated address, which
 * cannot be done through `fetch` without also breaking TLS hostname
 * verification. The window is small, every hop is re-validated, and what
 * sits behind it on this deployment is a metadata endpoint that returns
 * nothing without a token header we never send.
 */

export type FetchedPage = {
  /** The final URL, after redirects. */
  url: string;
  html: string;
};

export type FetchFailure =
  | "invalid-url"
  | "blocked"
  | "unreachable"
  | "http-error"
  | "too-large"
  | "not-html";

export type FetchPageResult =
  | { ok: true; page: FetchedPage }
  | { ok: false; reason: FetchFailure };

/** Resolve the host and refuse unless every answer is publicly routable. */
async function hostIsPublic(hostname: string): Promise<boolean> {
  if (isObviouslyLocalHostname(hostname)) {
    return false;
  }

  // An IP literal needs no resolver; judge it directly.
  const literal = hostname.replace(/^\[|\]$/g, "");

  if (/^[0-9.]+$/.test(literal) || literal.includes(":")) {
    return isPublicAddress(literal);
  }

  try {
    const addresses = await lookup(hostname, { all: true, verbatim: true });

    return addresses.length > 0 && addresses.every((entry) => isPublicAddress(entry.address));
  } catch {
    // NXDOMAIN, or a resolver that is not answering. Either way, not fetchable.
    return false;
  }
}

/** Read the body with a hard ceiling, decoding as the response declares. */
async function readCapped(response: Response): Promise<string | null> {
  const body = response.body;

  if (!body) {
    return null;
  }

  const charset = /charset=([\w-]+)/i.exec(response.headers.get("content-type") ?? "")?.[1];

  const chunks: Uint8Array[] = [];
  let total = 0;

  const reader = body.getReader();

  try {
    for (;;) {
      const { done, value } = await reader.read();

      if (done) {
        break;
      }

      total += value.byteLength;

      if (total > MAX_RESPONSE_BYTES) {
        return null;
      }

      chunks.push(value);
    }
  } finally {
    // Releases the socket whether we finished or bailed at the cap.
    await reader.cancel().catch(() => {});
  }

  const merged = new Uint8Array(total);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    // `fatal: false`, so a page that lies about its encoding still yields
    // text with replacement characters rather than nothing at all.
    return new TextDecoder(charset ?? "utf-8", { fatal: false }).decode(merged);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(merged);
  }
}

export async function fetchJobPage(rawUrl: string): Promise<FetchPageResult> {
  const normalised = normaliseJobUrl(rawUrl);

  if (!normalised.ok) {
    return { ok: false, reason: normalised.reason };
  }

  let current = normalised.url;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!(await hostIsPublic(current.hostname))) {
      return { ok: false, reason: "blocked" };
    }

    let response: Response;

    try {
      response = await fetch(current, {
        method: "GET",
        // Followed by hand so each hop gets the address check above.
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml",
          "accept-language": "en",
        },
        // No ambient credentials, and no hint of where the user came from.
        credentials: "omit",
        referrerPolicy: "no-referrer",
        cache: "no-store",
      });
    } catch {
      // Timeout, DNS failure, TLS failure, connection reset.
      return { ok: false, reason: "unreachable" };
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");

      // Drain the redirect's body so the connection is not left hanging.
      await response.body?.cancel().catch(() => {});

      if (!location) {
        return { ok: false, reason: "http-error" };
      }

      let next: URL;

      try {
        next = new URL(location, current);
      } catch {
        return { ok: false, reason: "blocked" };
      }

      // Re-run the full normalisation, not just the address check: a redirect
      // to a different scheme or port has to clear the same bar as the URL
      // the user typed.
      const checked = normaliseJobUrl(next.toString());

      if (!checked.ok) {
        return { ok: false, reason: "blocked" };
      }

      current = checked.url;
      continue;
    }

    if (!response.ok) {
      await response.body?.cancel().catch(() => {});

      return { ok: false, reason: "http-error" };
    }

    const contentType = response.headers.get("content-type") ?? "";

    if (contentType !== "" && !/text\/html|application\/xhtml|text\/plain/i.test(contentType)) {
      await response.body?.cancel().catch(() => {});

      return { ok: false, reason: "not-html" };
    }

    const html = await readCapped(response);

    if (html === null) {
      return { ok: false, reason: "too-large" };
    }

    return { ok: true, page: { url: current.toString(), html } };
  }

  return { ok: false, reason: "unreachable" };
}
