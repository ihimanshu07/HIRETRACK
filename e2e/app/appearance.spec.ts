import { expect, test } from "@playwright/test";

import { DEMO } from "../accounts";

/**
 * Dark mode, and the hydration bug it used to cause.
 *
 * next-themes writes the class onto `<html>` from an inline script before
 * paint, which is the only way to avoid a flash — and the reason the theme
 * control cannot be rendered on the server. Both halves are asserted: the
 * class actually changes, and the page logs no React error while it does.
 */

test("the theme can be switched, persists, and logs no hydration error", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  await page.goto("/dashboard");

  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(html).toHaveClass(/dark/);

  /* Stored in localStorage, so a reload must not flash back to light. */
  await page.reload();
  await expect(html).toHaveClass(/dark/);

  /* Put it back, so the rest of the suite sees the account as it found it. */
  await page.getByRole("button", { name: /^Account menu for/ }).click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(html).not.toHaveClass(/dark/);

  expect(errors).toEqual([]);
});

test("the header button switches the theme in one press", async ({ page }) => {
  await page.goto("/dashboard");

  const html = page.locator("html");
  await expect(html).not.toHaveClass(/dark/);

  /* The label names the destination, so it flips with the theme. */
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(html).toHaveClass(/dark/);
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(html).not.toHaveClass(/dark/);
});

test("signing out is a POST and ends the session", async ({ page }) => {
  await page.goto("/dashboard");

  await page.getByRole("button", { name: /^Account menu for/ }).click();
  /* `menuitem`: Radix gives the role to the submit button it renders. */
  await page.getByRole("menuitem", { name: "Sign out" }).click();

  await expect(page).toHaveURL(/\/login|\/$/);

  /* And the protected pages are protected again. */
  await page.goto("/board");
  await expect(page).toHaveURL(/\/login/);

  /*
   * Signing in again, to prove the round trip rather than to repair
   * anything: sessions are JWTs, so clearing the cookie in this context
   * leaves the saved storage state other tests load untouched.
   */
  await page.getByLabel("Email").fill(DEMO.email);
  await page.getByLabel("Password").fill(DEMO.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});
