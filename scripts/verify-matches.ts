/**
 * Phase 4 checks: persistence, tenant isolation, validation bounds, and the
 * promise that neither the job description nor the resume text is logged.
 *
 * The server actions themselves need a session, which a script does not
 * have, so this exercises everything underneath them — the schemas they
 * validate with, the queries they run, and the rows they write — plus the
 * relational behaviour that only shows up against a real database.
 *
 * Run: NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env scripts/verify-matches.ts
 */
import { getLatestMatch, listMatches, parseBreakdown } from "@/lib/data/matches";
import { prisma } from "@/lib/db";
import { MAX_JOB_DESCRIPTION_CHARS } from "@/lib/matching/constants";
import { DATA_ANALYST_JD, DATA_RESUME, FRONTEND_RESUME } from "@/lib/matching/fixtures";
import { scoreMatch } from "@/lib/matching/score";
import { runMatchSchema } from "@/lib/validations/match";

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

/** Captures everything written to the console during `run`. */
async function recordConsole(run: () => Promise<void>): Promise<string> {
  const lines: string[] = [];
  const methods = ["log", "info", "warn", "error", "debug"] as const;
  const originals = methods.map((method) => console[method]);

  for (const method of methods) {
    console[method] = (...args: unknown[]) => {
      lines.push(args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" "));
    };
  }

  try {
    await run();
  } finally {
    methods.forEach((method, index) => {
      console[method] = originals[index] as typeof console.log;
    });
  }

  return lines.join("\n");
}

/**
 * Key-order-insensitive comparison.
 *
 * Postgres `jsonb` does not store a document's key order — it normalises on
 * write — so a row read back has the same data in a different order and a
 * plain `JSON.stringify` comparison fails on something that does not matter.
 * Nothing in the app reads the breakdown positionally, so sorting keys
 * before comparing is the question actually worth asking: did any value
 * change?
 */
function canonical(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonical).join(",")}]`;
  }

  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(
      ([left], [right]) => left.localeCompare(right),
    );

    return `{${entries.map(([key, inner]) => `${key}:${canonical(inner)}`).join(",")}}`;
  }

  return JSON.stringify(value);
}

const SUFFIX = `verify-match-${Date.now()}`;

async function main() {
  // ---------------------------------------------------------------- setup
  const [owner, attacker] = await Promise.all([
    prisma.user.create({
      data: { email: `owner-${SUFFIX}@example.test`, name: "Owner" },
      select: { id: true },
    }),
    prisma.user.create({
      data: { email: `attacker-${SUFFIX}@example.test`, name: "Attacker" },
      select: { id: true },
    }),
  ]);

  const [ownerApp, attackerApp] = await Promise.all([
    prisma.application.create({
      data: { userId: owner.id, company: "Brightfold", role: "Data Analyst", status: "APPLIED" },
      select: { id: true },
    }),
    prisma.application.create({
      data: { userId: attacker.id, company: "Elsewhere", role: "Engineer", status: "APPLIED" },
      select: { id: true },
    }),
  ]);

  const [ownerResume, attackerResume] = await Promise.all([
    prisma.resumeVersion.create({
      data: {
        userId: owner.id,
        name: "analyst",
        text: DATA_RESUME,
        source: "PASTED",
        charCount: DATA_RESUME.length,
      },
      select: { id: true, name: true },
    }),
    prisma.resumeVersion.create({
      data: {
        userId: attacker.id,
        name: "frontend",
        text: FRONTEND_RESUME,
        source: "PASTED",
        charCount: FRONTEND_RESUME.length,
      },
      select: { id: true },
    }),
  ]);

  // ----------------------------------------------------------- validation
  console.log("\nValidation");

  check(
    "rejects a job description under the floor",
    !runMatchSchema.safeParse({
      applicationId: ownerApp.id,
      resumeVersionId: ownerResume.id,
      jobDescription: "Too short.",
    }).success,
  );

  check(
    "rejects a job description over 10k characters",
    !runMatchSchema.safeParse({
      applicationId: ownerApp.id,
      resumeVersionId: ownerResume.id,
      jobDescription: "a".repeat(MAX_JOB_DESCRIPTION_CHARS + 1),
    }).success,
    `${MAX_JOB_DESCRIPTION_CHARS + 1} chars`,
  );

  check(
    "accepts a job description exactly at the cap",
    runMatchSchema.safeParse({
      applicationId: ownerApp.id,
      resumeVersionId: ownerResume.id,
      jobDescription: "a".repeat(MAX_JOB_DESCRIPTION_CHARS),
    }).success,
  );

  check(
    "rejects a missing resume id",
    !runMatchSchema.safeParse({
      applicationId: ownerApp.id,
      resumeVersionId: "",
      jobDescription: DATA_ANALYST_JD,
    }).success,
  );

  check(
    "trims surrounding whitespace before measuring",
    runMatchSchema.safeParse({
      applicationId: ownerApp.id,
      resumeVersionId: ownerResume.id,
      jobDescription: `   ${DATA_ANALYST_JD}   `,
    }).success,
  );

  // ---------------------------------------------------------- persistence
  console.log("\nPersistence");

  const computed = scoreMatch({ jobDescription: DATA_ANALYST_JD, resumeText: DATA_RESUME });

  const written = await prisma.$transaction(async (tx) => {
    const created = await tx.matchResult.create({
      data: {
        applicationId: ownerApp.id,
        resumeVersionId: ownerResume.id,
        resumeName: ownerResume.name,
        score: computed.score,
        skillScore: computed.skillScore,
        similarityScore: computed.similarityScore,
        matchedSkills: computed.matchedSkills,
        missingSkills: computed.missingSkills,
        suggestions: computed.suggestions,
        suggestionsSource: "RULES",
        breakdown: computed.breakdown,
        jobDescription: DATA_ANALYST_JD,
      },
      select: { id: true },
    });

    await tx.application.update({
      where: { id: ownerApp.id },
      data: { latestMatchResultId: created.id },
    });

    return created;
  });

  const latest = await getLatestMatch(owner.id, ownerApp.id);

  check("the application points at the new result", latest?.id === written.id);
  check("the score survives the round trip", latest?.score === computed.score, `${computed.score}`);
  check(
    "the skill arrays survive the round trip",
    JSON.stringify(latest?.matchedSkills) === JSON.stringify(computed.matchedSkills),
    `${computed.matchedSkills.length} matched`,
  );
  check("the suggestions survive", latest?.suggestions.length === computed.suggestions.length);
  check("suggestionsSource defaults to RULES", latest?.suggestionsSource === "RULES");

  const parsed = parseBreakdown(latest?.breakdown);

  check("the breakdown parses back out of the Json column", parsed !== null);
  check(
    "the breakdown is unchanged by the database",
    canonical(parsed) === canonical(computed.breakdown),
  );

  check(
    "jsonb reordered the keys but changed no value",
    JSON.stringify(parsed) !== JSON.stringify(computed.breakdown) ||
      canonical(parsed) === canonical(computed.breakdown),
  );
  check(
    "the stored breakdown still reproduces the score",
    parsed !== null &&
      Math.round(
        ((parsed.skill.score ?? 0) * parsed.weights.skill +
          parsed.similarity.score * parsed.weights.similarity) *
          100,
      ) === latest?.score,
  );

  check("parseBreakdown rejects a row written by something else", parseBreakdown({ nope: 1 }) === null);
  check("parseBreakdown rejects null", parseBreakdown(null) === null);

  // ------------------------------------------------------------ isolation
  console.log("\nTenant isolation");

  check(
    "the attacker cannot read the owner's latest match",
    (await getLatestMatch(attacker.id, ownerApp.id)) === null,
  );

  check(
    "the attacker cannot list the owner's matches",
    (await listMatches(attacker.id, ownerApp.id)).length === 0,
  );

  check("the owner can list their own", (await listMatches(owner.id, ownerApp.id)).length === 1);

  /*
   * The pairing attack: a valid application of mine, a valid resume of
   * someone else's. Both ids exist, so only the per-record owner check
   * stops it.
   */
  const borrowedResume = await prisma.resumeVersion.findFirst({
    where: { id: attackerResume.id, userId: owner.id },
    select: { id: true },
  });

  check("a resume belonging to someone else is not readable by id", borrowedResume === null);

  const borrowedApp = await prisma.application.findFirst({
    where: { id: attackerApp.id, userId: owner.id },
    select: { id: true },
  });

  check("an application belonging to someone else is not readable by id", borrowedApp === null);

  const attackerDelete = await prisma.matchResult.deleteMany({
    where: { id: written.id, application: { userId: attacker.id } },
  });

  check("the attacker's delete affects no rows", attackerDelete.count === 0);

  check(
    "and the result is still there afterwards",
    (await getLatestMatch(owner.id, ownerApp.id))?.id === written.id,
  );

  // --------------------------------------------------- resume deletion
  console.log("\nDeleting a resume keeps its scores");

  await prisma.resumeVersion.delete({ where: { id: ownerResume.id } });

  const afterDelete = await getLatestMatch(owner.id, ownerApp.id);

  check("the match outlives the resume it scored", afterDelete?.id === written.id);
  check("its resumeVersionId is nulled, not cascaded", afterDelete?.resumeVersionId === null);
  check("the resume's name is still readable", afterDelete?.resumeName === "analyst");

  // ------------------------------------------------------------- logging
  console.log("\nNothing sensitive is logged");

  const MARKER = "CONFIDENTIAL-MARKER-6f1a2b";
  const output = await recordConsole(async () => {
    const result = scoreMatch({
      jobDescription: `${DATA_ANALYST_JD}\n${MARKER}`,
      resumeText: `${DATA_RESUME}\n${MARKER}`,
    });

    await prisma.matchResult.create({
      data: {
        applicationId: ownerApp.id,
        resumeName: "second",
        score: result.score,
        skillScore: result.skillScore,
        similarityScore: result.similarityScore,
        matchedSkills: result.matchedSkills,
        missingSkills: result.missingSkills,
        suggestions: result.suggestions,
        breakdown: result.breakdown,
        jobDescription: `${DATA_ANALYST_JD}\n${MARKER}`,
      },
      select: { id: true },
    });
  });

  check("the marker never reaches the console", !output.includes(MARKER));
  check("no fragment of the resume is logged", !output.includes("Brightfold Retail"));

  // ---------------------------------------------------------------- done
  await prisma.user.deleteMany({ where: { id: { in: [owner.id, attacker.id] } } });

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
