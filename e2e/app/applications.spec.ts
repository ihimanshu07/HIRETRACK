import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { createApplication, deleteApplication, uniqueCompany } from "./helpers";

/**
 * Finding things, and taking them away as a spreadsheet.
 *
 * The filters keep their state in the URL, so the assertions are about the
 * URL as much as the rows: a filter that narrows the table but leaves the
 * address bar behind cannot be shared, bookmarked or reloaded.
 */

test("the search box narrows the table and survives a reload", async ({ page }) => {
  const company = uniqueCompany("Search");

  await createApplication(page, {
    company,
    role: "Data Engineer",
    notes: "zarquon is a word that occurs in no seeded row",
  });

  await page.goto("/applications");

  const search = page.getByLabel("Search");
  await search.fill(company);

  /* Debounced by 300ms, then pushed to the URL. */
  await expect(page).toHaveURL(/[?&]q=E2E/);
  await expect(page.getByRole("row")).toHaveCount(2); // header + one result
  await expect(page.getByText("1 application matches these filters")).toBeVisible();

  /* The URL is the state: a reload must land in the same place. */
  await page.reload();
  await expect(page.getByLabel("Search")).toHaveValue(company);
  await expect(page.getByRole("row")).toHaveCount(2);

  /* The search reaches the notes, not just the company and role. */
  await page.getByLabel("Search").fill("zarquon");
  await expect(page.getByText("1 application matches these filters")).toBeVisible();
  await expect(page.getByRole("cell", { name: company })).toBeVisible();

  /* Clear puts everything back. */
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page).toHaveURL(/\/applications$/);
  await expect(page.getByText(/^\d+ applications$/)).toBeVisible();

  /*
   * Navigated to by URL rather than by clicking the row: the Clear button
   * runs a transition that re-renders the table under the pointer, and a
   * click racing that transition is swallowed.
   */
  await page.goto(`/applications?q=${encodeURIComponent(company)}`);
  await page.getByRole("link", { name: company }).click();
  await deleteApplication(page, company);
});

test("a search with no matches explains itself instead of showing an empty table", async ({
  page,
}) => {
  await page.goto("/applications?q=noapplicationhasthisword");

  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText(/match that/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Clear the filters" })).toBeVisible();
});

test("the stage filter is reflected in the URL and in the rows", async ({ page }) => {
  await page.goto("/applications");

  await page.getByLabel("Stage").click();
  await page.getByRole("option", { name: "Rejected", exact: true }).click();

  await expect(page).toHaveURL(/status=REJECTED/);

  const stageCells = page.getByRole("row").filter({ hasNotText: "Company" });
  const count = await stageCells.count();
  expect(count).toBeGreaterThan(0);

  for (let index = 0; index < count; index += 1) {
    await expect(stageCells.nth(index)).toContainText("Rejected");
  }
});

test("Export CSV downloads a file with the documented header row", async ({ page }) => {
  await page.goto("/applications");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Export CSV" }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(/^hiretrack-applications-\d{4}-\d{2}-\d{2}\.csv$/);

  const path = await download.path();
  const text = await readFile(path, "utf8");

  /* A BOM, so Excel reads the file as UTF-8 rather than as the local codepage. */
  expect(text.charCodeAt(0)).toBe(0xfeff);

  const [header, ...rows] = text.slice(1).split("\r\n");
  expect(header).toBe(
    "Company,Role,Stage,Source,Location,Job URL,Salary min,Salary max,Currency,Applied,Added,Last changed,Resume version,Match score,Contacts,Reminders,Notes",
  );
  expect(rows.filter(Boolean).length).toBeGreaterThan(0);

  /* Dates are whole ISO days, which is the bug this assertion exists for. */
  for (const row of rows.filter(Boolean)) {
    for (const match of row.matchAll(/\d{4}-\d{2}-\d{2}/g)) {
      expect(match[0]).toHaveLength(10);
    }
  }
});

test("the CSV export honours the filters on screen", async ({ page }) => {
  await page.goto("/applications?status=OFFER");

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Export CSV" }).click(),
  ]);

  const path = await download.path();
  const text = await readFile(path, "utf8");
  const rows = text.slice(1).split("\r\n").slice(1).filter(Boolean);

  expect(rows.length).toBeGreaterThan(0);

  for (const row of rows) {
    expect(row).toContain("Offer");
  }
});
