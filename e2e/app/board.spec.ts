import { expect, test } from "@playwright/test";

import { createApplication, deleteApplication, uniqueCompany } from "./helpers";

/**
 * The board: a card gets created, moved, and the move gets logged.
 *
 * Drag and drop is not driven here. dnd-kit's pointer sensor needs a
 * synthetic drag that Playwright can only approximate, and a flaky test of
 * the mouse would hide the thing that actually matters — that a stage change
 * writes a `StageHistory` row. The move menu is the accessible path to the
 * same server action, so it is the one under test, and the timeline is the
 * assertion.
 *
 * The columns are located by `aria-labelledby`, not by their heading text:
 * the heading carries a card count, so matching on words would break every
 * time the count changed.
 */

const column = (status: string) => `section[aria-labelledby="column-${status}-heading"]`;

test("a new card appears on the board and can be moved through a stage", async ({ page }) => {
  const company = uniqueCompany("Board");

  await createApplication(page, {
    company,
    role: "Platform Engineer",
    status: "Wishlist",
  });

  await page.goto("/board");

  const card = page.locator("li").filter({ hasText: company });
  await expect(page.locator(column("WISHLIST")).getByText(company)).toBeVisible();

  await card.getByRole("button", { name: `Move ${company} to another stage` }).click();
  await page.getByRole("menuitem", { name: "Applied", exact: true }).click();

  /*
   * The move is optimistic, so the card jumps before the server answers.
   * Reloading is what proves the write landed rather than the UI lying.
   */
  await page.reload();

  await expect(page.locator(column("APPLIED")).getByText(company)).toBeVisible();
  await expect(page.locator(column("WISHLIST")).getByText(company)).toHaveCount(0);

  /* And the stage change is in the audit trail, not just the status column. */
  await page.getByRole("link", { name: company }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: company })).toBeVisible();

  const history = page.locator('section[aria-labelledby="timeline-heading"]');
  await expect(history.getByText("Wishlist → Applied")).toBeVisible();
  await expect(history.getByText("Added as Wishlist")).toBeVisible();

  await deleteApplication(page, company);
});

test("the board shows all six columns", async ({ page }) => {
  await page.goto("/board");

  for (const [status, label] of [
    ["WISHLIST", "Wishlist"],
    ["APPLIED", "Applied"],
    ["ONLINE_ASSESSMENT", "Online assessment"],
    ["INTERVIEW", "Interview"],
    ["OFFER", "Offer"],
    ["REJECTED", "Rejected"],
  ] as const) {
    await expect(page.locator(column(status))).toContainText(label);
  }
});
