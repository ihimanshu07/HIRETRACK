import { expect, test } from "@playwright/test";

import { DEMO } from "../accounts";

/**
 * Sign-in failures.
 *
 * The happy path lives in `auth.setup.ts`, because the rest of the suite
 * depends on it. What is left is the part that is easy to get wrong and
 * invisible when it is: the error paths must not say whether the account
 * exists.
 */

test("a wrong password is rejected without saying the account exists", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill(DEMO.email);
  await page.getByLabel("Password").fill("definitely-not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();

  const message = (await alert.textContent()) ?? "";

  /* Still on /login, and no session was issued. */
  await expect(page).toHaveURL(/\/login/);

  /*
   * The copy must not distinguish the three failure modes. Anything that
   * names the account's existence is an enumeration oracle.
   */
  expect(message.toLowerCase()).not.toContain("no account");
  expect(message.toLowerCase()).not.toContain("not found");
  expect(message.toLowerCase()).not.toContain("does not exist");
});

test("an unknown email gives the same message as a wrong password", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill(DEMO.email);
  await page.getByLabel("Password").fill("definitely-not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  const wrongPassword = ((await page.getByRole("alert").textContent()) ?? "").trim();

  await page.goto("/login");
  await page.getByLabel("Email").fill(`nobody-${Date.now()}@hiretrack.dev`);
  await page.getByLabel("Password").fill("definitely-not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  const unknownEmail = ((await page.getByRole("alert").textContent()) ?? "").trim();

  expect(unknownEmail).toBe(wrongPassword);
});

test("the form validates before it reaches the server", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill("not-an-email");
  await page.getByLabel("Password").fill("x");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByLabel("Email")).toHaveAttribute("aria-invalid", "true");
});
