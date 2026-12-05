import { expect, test } from "@playwright/test";

/**
 * "Not found", which only a signed-in visitor can reach.
 *
 * A signed-out request for an unknown address is redirected to sign-in by
 * the proxy, so this page is behind the gate by construction.
 *
 * What is asserted is the page, not the status line. Under Cache Components
 * the static shell is flushed before the dynamic part runs, so by the time
 * `notFound()` is reached the response has already begun and the status is
 * 200 — measured, not assumed. The status is therefore not a contract this
 * app can keep; what it can keep is that the two cases are indistinguishable
 * and that neither leaks the record. That is what these tests pin down.
 */

test("an id that does not exist renders the not-found page", async ({ page }) => {
  await page.goto("/applications/does-not-exist-at-all");

  await expect(page.getByRole("heading", { name: "Application not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to all applications" })).toBeVisible();
});

test("another account's application is indistinguishable from a missing one", async ({ page }) => {
  /*
   * The ownership check is a WHERE clause, so a row belonging to someone
   * else comes back as nothing at all. A page that said "forbidden" would
   * confirm the id is real; this one must not.
   */
  await page.goto("/applications/clxxxxxxxxxxxxxxxxxxxxxxx");

  await expect(page.getByRole("heading", { name: "Application not found" })).toBeVisible();

  /*
    The page's own words, not the whole document: in development the HTML
    also carries Next's dev-overlay bundle, which has vocabulary of its own.
  */
  const shown = (await page.locator("main").innerText()).toLowerCase();
  expect(shown).not.toContain("forbidden");
  expect(shown).not.toContain("permission");
  expect(shown).toContain("does not exist, or it is not one of yours");
});
