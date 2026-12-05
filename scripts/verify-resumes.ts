/**
 * Phase 2 checks: extraction, limits, tenant isolation, and the promise that
 * resume text is never logged.
 *
 * Run: NODE_OPTIONS="--conditions=react-server" npx tsx --env-file=.env scripts/verify-resumes.ts <fixtureDir>
 */
import { readFile } from "node:fs/promises";

import { prisma } from "@/lib/db";
import { MAX_RESUME_BYTES, MIN_RESUME_CHARS } from "@/lib/resumes/constants";
import { extractResumeText } from "@/lib/resumes/extract";
import { extractSkillIds } from "@/lib/skills";
import { getResumeText, listResumes } from "@/lib/data/resumes";
import { pastedResumeSchema, resumeFileSchema } from "@/lib/validations/resume";

const DIR = process.argv[2] ?? ".";
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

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
  const originals = methods.map((m) => console[m]);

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

async function main() {
  console.log("\nExtraction");

  const pdfBytes = new Uint8Array(await readFile(`${DIR}/resume.pdf`));
  const docxBytes = new Uint8Array(await readFile(`${DIR}/resume.docx`));

  const pdf = await extractResumeText(
    new Uint8Array(pdfBytes),
    "application/pdf",
    "resume.pdf",
  );
  const docx = await extractResumeText(new Uint8Array(docxBytes), DOCX, "resume.docx");

  check("PDF extracts", pdf.ok, pdf.ok ? `${pdf.text.length} chars` : pdf.reason);
  check("DOCX extracts", docx.ok, docx.ok ? `${docx.text.length} chars` : docx.reason);
  check("PDF is tagged PDF", pdf.ok && pdf.source === "PDF");
  check("DOCX is tagged DOCX", docx.ok && docx.source === "DOCX");

  if (pdf.ok && docx.ok) {
    const fromPdf = new Set(extractSkillIds(pdf.text));
    const fromDocx = new Set(extractSkillIds(docx.text));
    const shared = [...fromPdf].filter((id) => fromDocx.has(id));

    check("both formats yield the same skills", shared.length === fromPdf.size, `${shared.length}`);
    check(
      "skills found include the obvious ones",
      ["go", "typescript", "postgresql", "kubernetes", "terraform", "kafka"].every((id) =>
        fromPdf.has(id),
      ),
      [...fromPdf].slice(0, 8).join(", "),
    );
    check("no stray control characters", !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(pdf.text));
  }

  console.log("\nRejections");

  const txt = await extractResumeText(
    new Uint8Array(await readFile(`${DIR}/notes.txt`)),
    "text/plain",
    "notes.txt",
  );
  check("a .txt is refused", !txt.ok && txt.reason === "unsupported-type");

  const broken = await extractResumeText(
    new Uint8Array(await readFile(`${DIR}/tiny.pdf`)),
    "application/pdf",
    "tiny.pdf",
  );
  check("a corrupt PDF is refused", !broken.ok && broken.reason === "unreadable");

  const empty = await extractResumeText(new Uint8Array(0), "application/pdf", "x.pdf");
  check("zero bytes is refused", !empty.ok);

  console.log("\nText is never logged");

  // The secret stands in for everything a real resume holds.
  const SECRET = "Narayanan-Confidential-7781-Bengaluru";
  const padded = `${SECRET} `.repeat(40);

  const output = await recordConsole(async () => {
    await extractResumeText(new TextEncoder().encode(padded), "application/pdf", "leak.pdf");
    await extractResumeText(new TextEncoder().encode(padded), DOCX, "leak.docx");
  });

  check("failure logs never contain the document text", !output.includes(SECRET), output.slice(0, 90));
  check("failure logs do name the failure", output.includes("extraction failed"));

  console.log("\nLimits");

  check(
    `file over ${MAX_RESUME_BYTES} bytes is rejected`,
    !resumeFileSchema.safeParse(
      new File([new Uint8Array(MAX_RESUME_BYTES + 1)], "big.pdf", { type: "application/pdf" }),
    ).success,
  );
  check(
    "file at the limit is accepted",
    resumeFileSchema.safeParse(
      new File([new Uint8Array(MAX_RESUME_BYTES)], "ok.pdf", { type: "application/pdf" }),
    ).success,
  );
  check("empty file is rejected", !resumeFileSchema.safeParse(new File([], "e.pdf")).success);
  check(
    "pasted text under the floor is rejected",
    !pastedResumeSchema.safeParse({ name: "x", text: "too short" }).success,
  );
  check(
    "pasted text at the floor is accepted",
    pastedResumeSchema.safeParse({ name: "x", text: "a".repeat(MIN_RESUME_CHARS) }).success,
  );
  check(
    "an unnamed resume is rejected",
    !pastedResumeSchema.safeParse({ name: "   ", text: "a".repeat(400) }).success,
  );

  console.log("\nTenant isolation");

  const [victim, attacker] = await Promise.all([
    prisma.user.upsert({
      where: { email: "resume-victim@hiretrack.test" },
      update: {},
      create: { email: "resume-victim@hiretrack.test", name: "Victim" },
      select: { id: true },
    }),
    prisma.user.upsert({
      where: { email: "resume-attacker@hiretrack.test" },
      update: {},
      create: { email: "resume-attacker@hiretrack.test", name: "Attacker" },
      select: { id: true },
    }),
  ]);

  await prisma.resumeVersion.deleteMany({
    where: { userId: { in: [victim.id, attacker.id] } },
  });

  const secret = await prisma.resumeVersion.create({
    data: {
      userId: victim.id,
      name: "Victim resume",
      text: `${SECRET} private employment history`,
      source: "PASTED",
      charCount: 44,
    },
    select: { id: true },
  });

  const attackerList = await listResumes(attacker.id);
  check("attacker's list excludes the victim's", attackerList.length === 0, `${attackerList.length}`);

  const stolen = await getResumeText(attacker.id, secret.id);
  check("attacker cannot read the victim's text by id", stolen === null);

  const owned = await getResumeText(victim.id, secret.id);
  check("owner can read their own", owned?.text.includes(SECRET) === true);

  const renamed = await prisma.resumeVersion.updateMany({
    where: { id: secret.id, userId: attacker.id },
    data: { name: "pwned" },
  });
  check("attacker's rename clause updates 0 rows", renamed.count === 0, `${renamed.count}`);

  const deleted = await prisma.resumeVersion.deleteMany({
    where: { id: secret.id, userId: attacker.id },
  });
  check("attacker's delete clause removes 0 rows", deleted.count === 0, `${deleted.count}`);

  const after = await prisma.resumeVersion.findUnique({
    where: { id: secret.id },
    select: { name: true, text: true },
  });
  check("the victim's resume is unchanged", after?.name === "Victim resume" && after.text.includes(SECRET));

  console.log("\nList never carries the text");

  const victimList = await listResumes(victim.id);
  check(
    "listResumes returns no text field",
    victimList.length === 1 && !("text" in victimList[0]),
    Object.keys(victimList[0] ?? {}).join(", "),
  );

  console.log("\nDuplicate names");

  let duplicateRejected = false;

  try {
    await prisma.resumeVersion.create({
      data: {
        userId: victim.id,
        name: "Victim resume",
        text: "a".repeat(200),
        source: "PASTED",
        charCount: 200,
      },
    });
  } catch {
    duplicateRejected = true;
  }

  check("the same name twice for one user is refused", duplicateRejected);

  const sameNameOtherUser = await prisma.resumeVersion.create({
    data: {
      userId: attacker.id,
      name: "Victim resume",
      text: "b".repeat(200),
      source: "PASTED",
      charCount: 200,
    },
    select: { id: true },
  });
  check("the same name is fine for a different user", Boolean(sameNameOtherUser.id));

  // Clean up the fixtures this script created.
  await prisma.user.deleteMany({
    where: { email: { in: ["resume-victim@hiretrack.test", "resume-attacker@hiretrack.test"] } },
  });

  console.log(`\n${passed} passed, ${failed} failed\n`);

  await prisma.$disconnect();

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
