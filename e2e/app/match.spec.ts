import { expect, test } from "@playwright/test";

import { createApplication, deleteApplication, uniqueCompany } from "./helpers";

/**
 * Resume Match, end to end.
 *
 * The engine itself has unit tests; what those cannot cover is the round
 * trip — resume saved, job description posted, score stored, badge on the
 * card. The numbers asserted here are the deterministic engine's, which is
 * the whole point of the feature: the same two documents give the same score
 * on every run, so the test can assert a range rather than hope.
 *
 * The resume is pasted rather than uploaded. A PDF fixture would test
 * `pdf-parse`, which is not HireTrack's code, and would make the spec
 * depend on a binary blob in the repository.
 */

const RESUME_TEXT = `
Priya Raman — Backend Engineer

Experience
  Senior Backend Engineer, Meridian Logistics (2023—present)
    Built and operated REST and GraphQL services in Python and TypeScript on
    AWS. Owned the PostgreSQL schema, wrote the migrations, and tuned the
    slow queries. Containerised the fleet with Docker and shipped it through
    Kubernetes. Added Redis caching in front of the pricing endpoint.
  Backend Engineer, Farrow Health (2020—2023)
    Node.js and Express services, PostgreSQL, Terraform for the infrastructure,
    GitHub Actions for CI. Wrote the integration tests in Pytest.

Skills
  Python, TypeScript, Node.js, PostgreSQL, Redis, Docker, Kubernetes, AWS,
  Terraform, REST, GraphQL, Git, CI/CD, unit testing, system design.

Education
  BE Computer Science, Anna University.
`.trim();

const JOB_DESCRIPTION = `
Senior Backend Engineer

We are looking for a backend engineer to own our payments platform. You will
design and build services in Python, run them on AWS, and keep PostgreSQL
healthy under load. Required: strong Python, PostgreSQL, Docker, and REST API
design. Required: experience with Kubernetes in production. You will also work
with Redis for caching and Terraform for infrastructure.

Nice to have: Kafka, Go, and experience with Snowflake or dbt.

You will write tests, review code, and be on call for the services you own.
`.trim();

test("a pasted resume scores a job description, explainably, and the score reaches the board", async ({
  page,
}) => {
  const resumeName = `E2E resume ${Date.now().toString(36)}`;
  const company = uniqueCompany("Match");

  /* 1. Save a resume by pasting its text. */
  await page.goto("/resumes");
  await page.getByRole("button", { name: /^Add (resume|your first resume)$/ }).click();

  /*
    Scoped to the dialog: the resume list behind it has a "Rename <name>"
    button per row, and those carry an accessible name containing "Name".
  */
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("tab", { name: "Paste the text" }).click();
  await dialog.getByLabel("Name").fill(resumeName);
  await dialog.getByLabel("Resume text").fill(RESUME_TEXT);
  await dialog.getByRole("button", { name: "Save resume" }).click();

  /* `exact`, because the success toast quotes the name as well. */
  await expect(page.getByText(resumeName, { exact: true })).toBeVisible();

  /* 2. An application to score it against. */
  await createApplication(page, { company, role: "Senior Backend Engineer" });

  const match = page.locator('section[aria-labelledby="match-heading"]');
  await match.getByLabel("Resume").click();
  await page.getByRole("option", { name: resumeName }).click();

  /* 3. The length floor is enforced before anything is sent. */
  await match.getByLabel("Job description").fill("too short to be a posting");
  await match.getByRole("button", { name: "Check match" }).click();
  await expect(match.getByText(/at least 80 characters/)).toBeVisible();

  /* 4. Now the real posting. */
  await match.getByLabel("Job description").fill(JOB_DESCRIPTION);
  await match.getByRole("button", { name: "Check match" }).click();

  /*
   * A real overlap on a resume written to match: comfortably above the floor
   * and short of perfect, because the posting names Kafka, Go, Snowflake and
   * dbt and the resume does not.
   */
  const ring = match.getByLabel(/Match score \d+ out of 100/);
  await expect(ring).toBeVisible();

  const label = (await ring.getAttribute("aria-label")) ?? "";
  const score = Number(/Match score (\d+) out of 100/.exec(label)?.[1]);
  expect(score).toBeGreaterThan(40);
  expect(score).toBeLessThan(100);

  /* Matched and missing skills are both named. */
  await expect(match.getByText("PostgreSQL").first()).toBeVisible();
  await expect(match.getByText("Kafka").first()).toBeVisible();

  /* 5. Explainable, not a black box: both halves of the formula are shown. */
  await match.getByText("How this score was calculated").click();
  await expect(match.getByText("Skill overlap")).toBeVisible();
  await expect(match.getByText("Wording similarity")).toBeVisible();

  /* 6. The score survives a reload, and shows on the card. */
  await page.reload();
  await expect(match.getByLabel(`Match score ${score} out of 100`)).toBeVisible();

  await page.goto("/board");
  const card = page.locator("li").filter({ hasText: company });
  await expect(card.getByText("Resume match score:")).toBeAttached();

  /* 7. Clean up: the application, then the resume. */
  await page.getByRole("link", { name: company }).first().click();
  await deleteApplication(page, company);

  await page.goto("/resumes");
  await page.getByRole("button", { name: `Delete ${resumeName}` }).click();
  await page.getByRole("button", { name: "Delete resume" }).click();
  await expect(page.getByText(resumeName, { exact: true })).toHaveCount(0);
});

test("the form says where the score is worked out", async ({ page }) => {
  /*
   * Not decoration. The page asks someone to paste a job description and
   * names a saved resume, so it owes them a straight answer about where
   * those two documents go. If this copy is ever softened into marketing,
   * the test should fail and someone should have to think about it.
   */
  await page.goto("/applications");
  await page.getByRole("row").nth(1).getByRole("link").first().click();

  const match = page.locator('section[aria-labelledby="match-heading"]');
  await expect(match).toBeVisible();

  if ((await match.innerText()).includes("no saved resumes yet")) {
    await expect(match.getByRole("link", { name: "Add a resume" })).toBeVisible();

    return;
  }

  /* An application already scored shows its result; the form is behind this. */
  const again = match.getByRole("button", { name: "Check again" });

  if ((await again.count()) > 0) {
    await again.click();
  }

  await expect(match.getByText(/worked out on this server/)).toBeVisible();
  await expect(match.getByText(/No model takes part in it/)).toBeVisible();
});
