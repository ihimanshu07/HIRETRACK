import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

import { env, isGoogleAuthConfigured } from "@/lib/env";

/** Where a successful sign-in lands. */
export const DEFAULT_SIGNED_IN_PATH = "/dashboard";

/** Exact paths anyone may open. */
const PUBLIC_PATHS = new Set(["/", "/login", "/signup"]);

/**
 * Path prefixes the proxy does not gate.
 *
 * `/api/auth` must be here or the sign-in endpoints would redirect to the
 * sign-in page. `/share` is the read-only public board added in phase 7.
 *
 * `/guide` is the documentation, which someone has to be able to read before
 * deciding to create an account.
 *
 * `/api/cron` is listed because it is called by a scheduler, which has no
 * session cookie: a redirect to /login would silently stop the daily digest.
 * It is *not* unauthorized — the handler requires a constant-time match
 * against `CRON_SECRET` and fails closed when that is unset, so it is
 * authorized by a shared secret rather than by a session.
 */
const PUBLIC_PREFIXES = ["/api/auth", "/api/health", "/api/cron", "/guide", "/share"];

function isPublicPath(pathname: string): boolean {
  return (
    PUBLIC_PATHS.has(pathname) ||
    PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
  );
}

/**
 * The half of the auth configuration that holds no database and no Node-only
 * code, so it can be imported by `proxy.ts` and evaluated on every request.
 * The Prisma adapter and the credentials provider live in auth.ts.
 *
 * The proxy only ever reads the session cookie. Per the Next.js guidance it is
 * an *optimistic* check for redirects; the real gate is `requireUser()` in the
 * protected layout and in every server action and route handler.
 */
export const authConfig = {
  /**
   * Trust the Host header when building callback URLs.
   *
   * Required to run anywhere Auth.js cannot infer the deployment URL — any
   * self-hosted deployment, and `next start` locally. It means the app trusts
   * the proxy in front of it to set Host/X-Forwarded-Host honestly, which is
   * true on Vercel. Set `AUTH_URL` in production behind an untrusted proxy and
   * Auth.js uses that fixed value instead.
   */
  trustHost: true,

  pages: {
    signIn: "/login",
    error: "/login",
  },

  // Required: the credentials provider cannot use database sessions.
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  providers: isGoogleAuthConfigured
    ? [
        Google({
          clientId: env.AUTH_GOOGLE_ID,
          clientSecret: env.AUTH_GOOGLE_SECRET,
          // Always ask which Google account to use, rather than silently
          // reusing the one the browser is already signed in to.
          authorization: { params: { prompt: "select_account" } },
        }),
      ]
    : [],

  callbacks: {
    /**
     * Runs in the proxy for every matched request.
     */
    authorized({ auth, request: { nextUrl } }) {
      const isSignedIn = Boolean(auth?.user);
      const { pathname } = nextUrl;

      // Signed-in users have no business on the sign-in pages.
      if (isSignedIn && (pathname === "/login" || pathname === "/signup")) {
        return Response.redirect(new URL(DEFAULT_SIGNED_IN_PATH, nextUrl));
      }

      if (isPublicPath(pathname)) {
        return true;
      }

      // Returning false sends the user to `pages.signIn` with a callbackUrl,
      // so they come back to where they were headed. Anything not explicitly
      // public is protected: new routes are private by default.
      return isSignedIn;
    },

    /** Persist the user id into the token at sign-in. */
    jwt({ token, user }) {
      if (user?.id) {
        token.id = user.id;
      }

      return token;
    },

    /** Expose the user id to `auth()` callers. */
    session({ session, token }) {
      if (typeof token.id === "string") {
        session.user.id = token.id;
      }

      return session;
    },
  },
} satisfies NextAuthConfig;
