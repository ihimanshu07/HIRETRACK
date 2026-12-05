import { expect, test } from "@playwright/test";

/**
 * The theme switch on the pages anyone can reach.
 *
 * Someone reading the guide before they have an account is reading the
 * longest text in the product, so the switch has to be there and not behind
 * a sign-in. The landing page and sign-in page carry it for the same reason.
 */

for (const route of ["/", "/login", "/guide"]) {
  test(`${route} carries a theme switch that works without an account`, async ({ page }) => {
    await page.goto(route);

    const html = page.locator("html");
    await expect(html).not.toHaveClass(/dark/);

    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(html).toHaveClass(/dark/);

    /* And the choice is remembered across a navigation, not just a render. */
    await page.goto(route);
    await expect(html).toHaveClass(/dark/);
    await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  });
}
