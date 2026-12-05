/**
 * The seeded accounts the tests sign in as.
 *
 * `npm run db:seed` creates both. The password is read from the environment
 * exactly as the seed reads it, so overriding `SEED_DEMO_PASSWORD` keeps the
 * two in step instead of silently breaking sign-in.
 */
export const DEMO = {
  email: "demo@hiretrack.dev",
  password: process.env.SEED_DEMO_PASSWORD ?? "demo1234",
} as const;
