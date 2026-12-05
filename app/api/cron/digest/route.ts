import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

import { runDailyDigest } from "@/lib/email/digest-run";
import { env, isCronConfigured } from "@/lib/env";

/**
 * Daily reminder digest, triggered by Vercel Cron (see `vercel.json`).
 *
 * Vercel sends `Authorization: Bearer $CRON_SECRET` on every scheduled
 * invocation, so that header is the whole authorization story here: there is
 * no session, and the endpoint must therefore be useless to anyone who finds
 * the path.
 *
 * Fail closed: with `CRON_SECRET` unset the route refuses outright rather than
 * running unauthenticated. A misconfigured deployment sends no mail; it does
 * not send mail to everyone.
 */

/**
 * The digest sends one email per user; give it room beyond the platform's
 * short default. No `dynamic = "force-dynamic"`: Cache Components removed that
 * config in Next 16, and reading the Authorization header already makes this
 * handler request-time.
 */
export const maxDuration = 60;

/** Constant-time compare, so the response time cannot be used to guess the secret. */
function matchesSecret(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);

  // timingSafeEqual throws on a length mismatch, which would itself leak the
  // length, so compare the lengths through the same constant-time path.
  return a.length === b.length && timingSafeEqual(a, b);
}

function unauthorized() {
  return NextResponse.json(
    { status: "unauthorized" },
    { status: 401, headers: { "cache-control": "no-store" } },
  );
}

/** Where links in the email point. Prefers explicit config over the request. */
function baseUrl(request: NextRequest): string {
  const configured = env.APP_URL ?? env.AUTH_URL;

  if (configured) {
    return configured.replace(/\/$/, "");
  }

  return request.nextUrl.origin;
}

export async function GET(request: NextRequest) {
  if (!isCronConfigured) {
    console.error("[cron] CRON_SECRET is not set, so the digest will not run.");

    return NextResponse.json(
      { status: "not-configured" },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";

  if (!token || !matchesSecret(token, env.CRON_SECRET as string)) {
    return unauthorized();
  }

  try {
    const result = await runDailyDigest(new Date(), baseUrl(request));

    console.info("[cron] digest run", result);

    return NextResponse.json(
      { status: "ok", ...result },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[cron] digest failed", error);

    return NextResponse.json(
      { status: "error" },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}

/**
 * Vercel Cron issues GET. POST is accepted too so the same endpoint can be
 * driven by an external scheduler that insists on it.
 */
export const POST = GET;
