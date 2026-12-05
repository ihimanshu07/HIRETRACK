import { randomBytes } from "node:crypto";

/**
 * The token in a share URL.
 *
 * This is the whole of the authorization for a public board: anyone holding
 * the string sees the page, so the only thing standing between a stranger
 * and someone's job search is how hard the string is to guess.
 *
 * 24 random bytes is 192 bits, from `randomBytes` — the CSPRNG, not
 * `Math.random()`, which is seeded predictably and is not a secret-generating
 * function. base64url because the value goes in a path segment: no padding,
 * no `+` or `/` to be re-encoded by something in the middle and arrive as a
 * different token.
 */
const TOKEN_BYTES = 24;

export function generateShareToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/**
 * Cheap shape check before touching the database.
 *
 * A token that cannot be one of ours is answered without a query, so a
 * crawler walking `/share/wp-admin` costs nothing.
 */
export function looksLikeShareToken(value: string): boolean {
  return /^[A-Za-z0-9_-]{16,64}$/.test(value);
}
