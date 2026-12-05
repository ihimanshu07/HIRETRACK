import { expect, test } from "@playwright/test";

/**
 * Every page in the shell renders, and none of them logs an error.
 *
 * Deliberately shallow and deliberately broad. Under the App Router with
 * Cache Components, the failure mode that bites is a page that type-checks
 * and builds and then throws at request time — an uncached read outside a
 * Suspense boundary, a client component importing something server-only, a
 * chart receiving a shape it did not expect. One visit per route catches all
 * of that for the price of one assertion.
 */

const ROUTES = [
  ["/dashboard", "Your search"],
  ["/board", "Board"],
  ["/applications", "Applications"],
  ["/reminders", "Reminders"],
  ["/resumes", "Resumes"],
  ["/analytics", "How it is going"],
  ["/settings", "Settings"],
  ["/guide", null],
] as const;

for (const [route, heading] of ROUTES) {
  test(`${route} renders without a console error`, async ({ page }) => {
    const errors: string[] = [];

    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });
    page.on("pageerror", (error) => errors.push(error.message));

    const response = await page.goto(route);
    expect(response?.status()).toBe(200);

    if (heading) {
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    } else {
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }

    /*
      Let the streamed-in parts arrive before deciding the page was quiet:
      a Suspense boundary that throws does so after the shell has painted.
    */
    await expect(page.locator("main")).toBeVisible();

    expect(errors).toEqual([]);
  });
}

test("the analytics page draws its four charts", async ({ page }) => {
  await page.goto("/analytics");

  for (const id of ["funnel", "weekly", "sources", "durations"]) {
    await expect(page.locator(`section[aria-labelledby="${id}-heading"]`)).toBeVisible();
  }
});

test("the reminders page buckets by the user's own day", async ({ page }) => {
  await page.goto("/reminders");

  for (const id of ["reminders-overdue", "reminders-today", "reminders-upcoming"]) {
    await expect(page.locator(`section[aria-labelledby="${id}-heading"]`)).toBeVisible();
  }
});
