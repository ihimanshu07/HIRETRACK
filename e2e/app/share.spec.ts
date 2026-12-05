import { expect, test } from "@playwright/test";

/**
 * Share links: what a stranger with the address can see, and what they cannot.
 *
 * The leak this guards against is additive, not accidental: the private
 * board's query grows a column, and the public page quietly starts rendering
 * it. So the assertions are mostly negative — the salary figures, the notes
 * and the contacts that are definitely in the seeded data must not appear in
 * the anonymous page's HTML at all, not merely be hidden by CSS.
 */

test("a link opens a read-only board for a signed-out visitor, and closing it shuts the door", async ({
  page,
  browser,
}) => {
  const label = `E2E share ${Date.now().toString(36)}`;

  await page.goto("/settings");

  const sharing = page.locator('section[aria-labelledby="sharing-heading"]');
  await sharing.getByLabel("What is it for? (optional)").fill(label);
  await sharing.getByRole("button", { name: "Create link" }).click();

  const row = sharing.locator("li").filter({ hasText: label });
  await expect(row).toBeVisible();

  const printed = (await row.getByText(/^\/share\//).textContent()) ?? "";
  const path = printed.trim();
  expect(path).toMatch(/^\/share\/[A-Za-z0-9_-]{16,64}$/);

  /* A context with no cookies: the visitor is a stranger. */
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const visitor = await anonymous.newPage();

  try {
    const response = await visitor.goto(path);
    expect(response?.status()).toBe(200);

    await expect(visitor.getByRole("heading", { level: 1 })).toContainText(/applications|job search/);
    await expect(visitor.getByText(label)).toBeVisible();

    /* Companies and stages are the point of the page, so they are there. */
    const html = await visitor.content();
    expect(html).toContain("Applied");

    /*
     * And the private columns are not — not hidden by CSS, absent from the
     * bytes. Every string below is in the seeded demo data, so a selector
     * that grew a column would fail here rather than ship quietly. The
     * server component's flight payload is inlined in this HTML too, which
     * is exactly why checking the raw document is worth more than checking
     * what is visible.
     */
    for (const forbidden of [
      "185000",
      "185,000",
      "Former colleague",
      "Craft interview next",
    ]) {
      expect(html).not.toContain(forbidden);
    }

    /*
     * No session was handed out either. Auth.js does set a CSRF and a
     * callback-url cookie on any route the proxy runs over, public ones
     * included, so the assertion is about the session token specifically
     * rather than about the cookie jar being empty.
     */
    const names = (await anonymous.cookies()).map((cookie) => cookie.name);
    expect(names.filter((name) => name.includes("session-token"))).toEqual([]);

    /* It must not be indexable. */
    expect(html).toMatch(/noindex/);
  } finally {
    /* Close the link, whatever happened above, so the account stays tidy. */
    await page.reload();
    const live = page
      .locator('section[aria-labelledby="sharing-heading"] li')
      .filter({ hasText: label });
    await live.getByRole("button", { name: "Close" }).click();
    await expect(live.getByText("closed", { exact: true })).toBeVisible();
  }

  /* The same address now explains itself rather than serving the board. */
  await visitor.goto(path);
  await expect(visitor.getByRole("heading", { level: 1 })).toContainText(
    "This link has been closed",
  );

  await anonymous.close();
});

test("a made-up token does not reveal whether anything was ever there", async ({ browser }) => {
  const anonymous = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const visitor = await anonymous.newPage();

  await visitor.goto("/share/aaaaaaaaaaaaaaaaaaaaaaaa");
  await expect(visitor.getByRole("heading", { level: 1 })).toContainText(
    "This link does not open anything",
  );

  await anonymous.close();
});
