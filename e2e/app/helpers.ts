import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/**
 * Helpers shared by the signed-in specs.
 *
 * Every spec that writes to the database also deletes what it wrote, so the
 * suite is re-runnable without re-seeding. These two functions are that
 * contract: `createApplication` returns the detail URL, and
 * `deleteApplication` takes it away again.
 */

/** A name no other run and no seeded row can collide with. */
export function uniqueCompany(label: string): string {
  return `E2E ${label} ${Date.now().toString(36)}`;
}

export async function createApplication(
  page: Page,
  fields: { company: string; role: string; status?: string; notes?: string },
): Promise<void> {
  await page.goto("/applications/new");

  await page.getByLabel("Company").fill(fields.company);
  await page.getByLabel("Role").fill(fields.role);

  if (fields.status) {
    await page.getByLabel("Status").click();
    await page.getByRole("option", { name: fields.status, exact: true }).click();
  }

  if (fields.notes) {
    await page.getByLabel("Notes").fill(fields.notes);
  }

  await page.getByRole("button", { name: "Add application" }).click();

  /* The action redirects to the new application's own page. */
  await expect(page.getByRole("heading", { level: 1, name: fields.company })).toBeVisible();
}

export async function deleteApplication(page: Page, company: string): Promise<void> {
  /* Already on the detail page in the usual case; be explicit anyway. */
  await expect(page.getByRole("heading", { level: 1, name: company })).toBeVisible();

  await page.getByRole("button", { name: "Delete", exact: true }).click();

  /*
   * Scoped to the dialog: the trigger that opened it is also a button named
   * "Delete", and picking the wrong one leaves the row in the database for
   * the next run to trip over.
   */
  const confirm = page.getByRole("alertdialog");
  await expect(confirm.getByRole("heading")).toContainText(company);
  await confirm.getByRole("button", { name: "Delete", exact: true }).click();

  await expect(page).toHaveURL(/\/applications(\?|$)/);
  await expect(page.getByRole("cell", { name: company })).toHaveCount(0);
}
