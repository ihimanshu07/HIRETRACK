import { expect, test as setup } from "@playwright/test";

import { DEMO } from "./accounts";
import { STORAGE_STATE } from "../playwright.config";

/**
 * Sign in once; every signed-in spec reuses the cookie.
 *
 * This is also the only test that exercises the happy path of the sign-in
 * form — the rest of the suite starts already authenticated, so if this
 * fails nothing else runs, which is the right dependency.
 */
setup("sign in as the demo account", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill(DEMO.email);
  await page.getByLabel("Password").fill(DEMO.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  /* The server action redirects; the dashboard heading is the proof. */
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { level: 1, name: "Your search" })).toBeVisible();

  await page.context().storageState({ path: STORAGE_STATE });
});
