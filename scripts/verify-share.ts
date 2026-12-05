/**
 * Phase 7 checks: the share link is the only door in HireTrack that opens
 * without a session, so the things that must be true of it are checked
 * against a real database rather than reasoned about.
 *
 * Run: NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env scripts/verify-share.ts
 */
import { prisma } from "@/lib/db";
import { getSharedBoard, listShareLinks, recordShareView } from "@/lib/data/share";
import { generateShareToken, looksLikeShareToken } from "@/lib/share/token";

let passed = 0;
let failed = 0;

function check(name: string, condition: boolean, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`  ok    ${name}${detail ? `  [${detail}]` : ""}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? `  [${detail}]` : ""}`);
  }
}

const SUFFIX = `verify-share-${Date.now()}`;
const DAY = 24 * 60 * 60 * 1000;

async function main() {
  console.log("\nToken");

  const tokens = new Set(Array.from({ length: 500 }, () => generateShareToken()));

  check("500 tokens are 500 distinct values", tokens.size === 500);
  check("a token is URL-safe", [...tokens].every((token) => /^[A-Za-z0-9_-]+$/.test(token)));
  check(
    "a token is at least 32 characters",
    [...tokens].every((token) => token.length >= 32),
    `${[...tokens][0].length} chars`,
  );
  check("the shape check accepts a real token", looksLikeShareToken([...tokens][0]));
  check("and rejects obvious junk", !looksLikeShareToken("../../etc/passwd"));
  check("and rejects an empty string", !looksLikeShareToken(""));

  // ---------------------------------------------------------------- setup
  const [owner, other] = await Promise.all([
    prisma.user.create({
      data: { email: `owner-${SUFFIX}@example.test`, name: "Ada Lovelace" },
      select: { id: true },
    }),
    prisma.user.create({
      data: { email: `other-${SUFFIX}@example.test`, name: "Someone Else" },
      select: { id: true },
    }),
  ]);

  await prisma.application.create({
    data: {
      userId: owner.id,
      company: "Brightfold",
      role: "Data Analyst",
      status: "INTERVIEW",
      appliedAt: new Date(),
      salaryMin: 90_000,
      salaryMax: 120_000,
      salaryCurrency: "GBP",
      notes: "SECRET-NOTE-do-not-publish",
      location: "Leeds",
    },
    select: { id: true },
  });

  await prisma.application.create({
    data: { userId: other.id, company: "Elsewhere", role: "Engineer", status: "APPLIED" },
    select: { id: true },
  });

  const live = await prisma.shareLink.create({
    data: { userId: owner.id, token: generateShareToken(), label: "For my mentor" },
    select: { id: true, token: true },
  });

  const revoked = await prisma.shareLink.create({
    data: { userId: owner.id, token: generateShareToken(), revokedAt: new Date() },
    select: { token: true },
  });

  const expired = await prisma.shareLink.create({
    data: {
      userId: owner.id,
      token: generateShareToken(),
      expiresAt: new Date(Date.now() - DAY),
    },
    select: { token: true },
  });

  const future = await prisma.shareLink.create({
    data: {
      userId: owner.id,
      token: generateShareToken(),
      expiresAt: new Date(Date.now() + DAY),
    },
    select: { token: true },
  });

  // ------------------------------------------------------------- opening
  console.log("\nWhat opens and what does not");

  const opened = await getSharedBoard(live.token);

  check("a live token opens the board", opened.ok);
  check(
    "a token one character off opens nothing",
    !(await getSharedBoard(`${live.token.slice(0, -1)}x`)).ok,
  );
  check("an unknown token is reported as unknown", (await getSharedBoard("a".repeat(32))).ok === false);
  check(
    "a revoked token says revoked, not unknown",
    !(await getSharedBoard(revoked.token)).ok &&
      (await getSharedBoard(revoked.token) as { failure: string }).failure === "revoked",
  );
  check(
    "an expired token says expired",
    (await getSharedBoard(expired.token) as { failure?: string }).failure === "expired",
  );
  check("a future expiry still opens", (await getSharedBoard(future.token)).ok);
  check("a path-traversal attempt is refused before any query", !(await getSharedBoard("../admin")).ok);

  // -------------------------------------------------------------- leakage
  console.log("\nWhat a viewer can see");

  if (opened.ok) {
    const serialised = JSON.stringify(opened.board);

    check("the owner's applications are there", opened.board.applications.length === 1);
    check("the company is shown", serialised.includes("Brightfold"));
    check("the role is shown", serialised.includes("Data Analyst"));

    check("the notes are NOT shown", !serialised.includes("SECRET-NOTE-do-not-publish"));
    check("the salary is NOT shown", !serialised.includes("90000") && !serialised.includes("120000"));
    check("the currency is NOT shown", !serialised.includes("GBP"));
    check("the location is NOT shown", !serialised.includes("Leeds"));

    check(
      "no other user's applications are included",
      !serialised.includes("Elsewhere"),
    );

    const fields = Object.keys(opened.board.applications[0]).sort().join(",");

    check(
      "the application shape is exactly the four public fields plus its id",
      fields === "appliedAt,company,id,role,status",
      fields,
    );
  }

  // ------------------------------------------------------------- counting
  console.log("\nView counting");

  await recordShareView(live.token);
  await recordShareView(live.token);

  const afterViews = await prisma.shareLink.findUnique({
    where: { token: live.token },
    select: { viewCount: true, lastViewedAt: true },
  });

  check("two views count two", afterViews?.viewCount === 2);
  check("the last view is recorded", afterViews?.lastViewedAt !== null);

  await recordShareView(revoked.token);

  const revokedAfter = await prisma.shareLink.findUnique({
    where: { token: revoked.token },
    select: { viewCount: true },
  });

  check("a revoked link does not accrue views", revokedAfter?.viewCount === 0);

  await recordShareView("not-a-token-at-all");
  check("counting an unknown token does not throw", true);

  // ------------------------------------------------------------ isolation
  console.log("\nTenant isolation");

  const ownerLinks = await listShareLinks(owner.id);
  const otherLinks = await listShareLinks(other.id);

  check("the owner sees their own four links", ownerLinks.length === 4);
  check("the other user sees none of them", otherLinks.length === 0);

  const stolen = await prisma.shareLink.updateMany({
    where: { id: live.id, userId: other.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });

  check("another user's revoke affects no rows", stolen.count === 0);
  check("and the link still opens afterwards", (await getSharedBoard(live.token)).ok);

  // ---------------------------------------------------------------- done
  await prisma.user.deleteMany({ where: { id: { in: [owner.id, other.id] } } });

  const orphans = await prisma.shareLink.count({ where: { token: live.token } });

  check("deleting the user takes the links with it", orphans === 0);

  console.log(`\n${passed} passed, ${failed} failed\n`);

  await prisma.$disconnect();

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exitCode = 1;
});
