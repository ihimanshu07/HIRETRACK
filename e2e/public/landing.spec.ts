import { expect, test } from "@playwright/test";

/**
 * The public surface: three pages that must work with no cookie at all.
 *
 * These are cheap and they catch the whole class of regression where a
 * component that needs a session creeps into a page that does not have one —
 * which under the App Router fails at request time, not at build time.
 */

test("the landing page renders and offers both ways in", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("application go?");
  await expect(page.getByRole("link", { name: "Start tracking" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
});

test("the guide is readable without an account", async ({ page }) => {
  await page.goto("/guide");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  /* The guide is the user documentation; the six stages are its spine. */
  await expect(page.getByText("Online assessment").first()).toBeVisible();
});

test("a protected page redirects to sign-in", async ({ page }) => {
  await page.goto("/board");

  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel("Email")).toBeVisible();
});

test("an unknown URL is treated as private, not as a 404", async ({ page }) => {
  /*
   * Routes are private by default: the proxy matcher covers everything that
   * is not on the public allow-list, so a signed-out visitor asking for an
   * address that does not exist is sent to sign-in rather than told whether
   * it exists. That is the behaviour, and it is worth pinning down — a
   * future route added without thought is protected until it is opened up.
   */
  await page.goto("/this-does-not-exist");

  await expect(page).toHaveURL(/\/login/);
});
