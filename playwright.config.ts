import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests.
 *
 * These run against a real dev server and a real database — the seeded
 * `demo@hiretrack.dev` account from `npm run db:seed`. That is deliberate:
 * every interesting thing in HireTrack is a server action writing through
 * Prisma with a tenant check in the WHERE clause, and a mocked database
 * would test none of it.
 *
 * Two consequences follow from sharing one database:
 *
 *   - `workers: 1`. Several specs count the demo account's applications, and
 *     a parallel spec adding one would make those counts wrong. Serial is
 *     slower and honest; parallel would be faster and flaky.
 *   - Every spec that writes also cleans up after itself, through the UI it
 *     is testing. A spec that leaves a row behind breaks the next run.
 *
 * `npm run test:e2e` reuses a dev server already listening on the port, so
 * the usual loop is `npm run dev` in one terminal and the tests in another.
 */

const PORT = Number(process.env.E2E_PORT ?? 3001);
const BASE_URL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

/* Signed-in state, written once by `e2e/auth.setup.ts`. Git-ignored. */
export const STORAGE_STATE = "e2e/.auth/demo.json";

export default defineConfig({
  testDir: "e2e",
  /* A dev-server page compiles on first hit, so the first action is slow. */
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : [["list"]],

  use: {
    baseURL: BASE_URL,
    /* A failure is worth a trace and a screenshot; a pass is not. */
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },

  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      /* Landing, sign-in, and the share page: no cookies at all. */
      name: "public",
      testDir: "e2e/public",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      /* Everything behind the session cookie. */
      name: "signed-in",
      testDir: "e2e/app",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: STORAGE_STATE },
    },
  ],

  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    stdout: "ignore",
    stderr: "pipe",
  },
});
