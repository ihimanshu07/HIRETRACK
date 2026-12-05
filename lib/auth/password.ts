import bcrypt from "bcryptjs";

/**
 * Work factor. 12 is a reasonable 2026 default: slow enough to matter against
 * offline cracking, fast enough (~250ms) for an interactive sign-in.
 */
const BCRYPT_ROUNDS = 12;

/**
 * A real hash of a value nobody can supply. Verified against when no user
 * exists for an email, so a missing account and a wrong password take the same
 * time and the endpoint does not become an account-enumeration oracle.
 */
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.aQp9yJ5VjQyFBWQZ1Qkrz5n4hJqI7Hy";

export function hashPassword(plaintext: string): Promise<string> {
  return bcrypt.hash(plaintext, BCRYPT_ROUNDS);
}

export function verifyPassword(plaintext: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plaintext, hash);
}

/** Burns the same time as a real comparison, then always fails. */
export async function verifyAgainstDummyHash(plaintext: string): Promise<false> {
  await bcrypt.compare(plaintext, DUMMY_HASH);
  return false;
}
