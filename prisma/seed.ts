import "dotenv/config";

import { randomBytes } from "node:crypto";

import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

import { PrismaClient } from "../generated/prisma/client";
import type { ApplicationStatus } from "../generated/prisma/enums";
import { SEED_APPLICATIONS, type SeedApplication } from "./seed-data";

const DEMO_EMAIL = "demo@hiretrack.dev";
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "demo1234";

/** Second tenant. Exists so ownership checks can be tested against real rows. */
const OTHER_EMAIL = "other@hiretrack.dev";

/** Gap between cards in a column. Dropping a card writes the midpoint. */
const POSITION_STEP = 1000;

const BCRYPT_ROUNDS = 12;

const MS_PER_DAY = 86_400_000;

/** Single clock for the whole run, so every relative date is consistent. */
const NOW = new Date();

function daysAgo(days: number, hour = 10, minute = 30): Date {
  const date = new Date(NOW.getTime() - days * MS_PER_DAY);
  date.setHours(hour, minute, 0, 0);
  return date;
}

function daysFromNow(days: number, hour = 9, minute = 0): Date {
  const date = new Date(NOW.getTime() + days * MS_PER_DAY);
  date.setHours(hour, minute, 0, 0);
  return date;
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

/**
 * Validates the hand-written fixtures before anything is written, so a typo in
 * seed-data.ts fails with a clear message instead of producing data that
 * silently breaks the analytics queries.
 */
function assertStagesAreChronological(apps: SeedApplication[]): void {
  for (const app of apps) {
    if (app.stages.length === 0) {
      throw new Error(`${app.company}: needs at least one stage`);
    }

    for (let i = 1; i < app.stages.length; i += 1) {
      if (app.stages[i].daysAgo >= app.stages[i - 1].daysAgo) {
        throw new Error(
          `${app.company}: stages must run oldest-first (${app.stages[i - 1].status} at ${
            app.stages[i - 1].daysAgo
          }d then ${app.stages[i].status} at ${app.stages[i].daysAgo}d)`,
        );
      }
    }
  }
}

async function seedDemoUser() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_ROUNDS);

  // Deleting the user cascades to applications, stage history, contacts,
  // reminders and share links, which makes the seed safe to re-run.
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Demo Job Seeker",
      passwordHash,
      emailVerified: daysAgo(120),
      timezone: "America/Los_Angeles",
      createdAt: daysAgo(120),
    },
  });

  // Next position to use in each column.
  const nextPosition = new Map<ApplicationStatus, number>();

  for (const app of SEED_APPLICATIONS) {
    const stages = app.stages;
    const firstStage = stages[0];
    const currentStage = stages[stages.length - 1];
    const appliedStage = stages.find((stage) => stage.status === "APPLIED");

    const position = nextPosition.get(currentStage.status) ?? POSITION_STEP;
    nextPosition.set(currentStage.status, position + POSITION_STEP);

    await prisma.application.create({
      data: {
        userId: user.id,
        company: app.company,
        role: app.role,
        jobUrl: app.jobUrl,
        location: app.location,
        source: app.source,
        salaryMin: app.salaryMin,
        salaryMax: app.salaryMax,
        resumeVersion: app.resumeVersion,
        notes: app.notes,
        appliedAt: appliedStage ? daysAgo(appliedStage.daysAgo) : null,
        status: currentStage.status,
        position,
        createdAt: daysAgo(firstStage.daysAgo),

        stageHistory: {
          create: stages.map((stage, index) => ({
            // The first row records the card being created, so it has no
            // previous status.
            fromStatus: index === 0 ? null : stages[index - 1].status,
            toStatus: stage.status,
            note: stage.note,
            changedAt: daysAgo(stage.daysAgo, 9 + (index % 8)),
          })),
        },

        contacts: {
          create: (app.contacts ?? []).map((contact) => ({
            name: contact.name,
            role: contact.role,
            email: contact.email,
            linkedinUrl: contact.linkedinUrl,
            phone: contact.phone,
            notes: contact.notes,
            createdAt: daysAgo(firstStage.daysAgo),
          })),
        },

        reminders: {
          create: (app.reminders ?? []).map((reminder) => ({
            type: reminder.type,
            dueAt: daysFromNow(reminder.dueInDays),
            note: reminder.note,
            completedAt: reminder.completed ? daysFromNow(reminder.dueInDays + 1) : null,
          })),
        },
      },
    });
  }

  await prisma.shareLink.create({
    data: {
      userId: user.id,
      token: randomBytes(24).toString("base64url"),
      label: "Shared with my mentor",
      createdAt: daysAgo(30),
    },
  });

  return user;
}

/**
 * A second account holding a couple of applications. Every API route added in
 * later phases must be unable to reach these rows while signed in as the demo
 * user.
 */
async function seedOtherUser() {
  await prisma.user.deleteMany({ where: { email: OTHER_EMAIL } });

  const user = await prisma.user.create({
    data: {
      email: OTHER_EMAIL,
      name: "Other Tenant",
      passwordHash: await bcrypt.hash(randomBytes(16).toString("hex"), BCRYPT_ROUNDS),
      createdAt: daysAgo(60),
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      company: "Acme Corp",
      role: "Platform Engineer",
      location: "Remote (EU)",
      source: "COMPANY_SITE",
      status: "APPLIED",
      position: POSITION_STEP,
      appliedAt: daysAgo(20),
      createdAt: daysAgo(22),
      notes: "Belongs to the other tenant — must never be visible to the demo user.",
      stageHistory: {
        create: [
          { toStatus: "WISHLIST", changedAt: daysAgo(22) },
          { fromStatus: "WISHLIST", toStatus: "APPLIED", changedAt: daysAgo(20) },
        ],
      },
    },
  });

  await prisma.application.create({
    data: {
      userId: user.id,
      company: "Globex",
      role: "Site Reliability Engineer",
      location: "Berlin, DE",
      source: "REFERRAL",
      status: "INTERVIEW",
      position: POSITION_STEP,
      appliedAt: daysAgo(30),
      createdAt: daysAgo(32),
      stageHistory: {
        create: [
          { toStatus: "WISHLIST", changedAt: daysAgo(32) },
          { fromStatus: "WISHLIST", toStatus: "APPLIED", changedAt: daysAgo(30) },
          { fromStatus: "APPLIED", toStatus: "INTERVIEW", changedAt: daysAgo(12) },
        ],
      },
      reminders: {
        create: [{ type: "INTERVIEW", dueAt: daysFromNow(3), note: "Other tenant's interview" }],
      },
    },
  });

  return user;
}

async function main() {
  assertStagesAreChronological(SEED_APPLICATIONS);

  const demoUser = await seedDemoUser();
  const otherUser = await seedOtherUser();

  const [applications, stageHistory, contacts, reminders, shareLinks] = await Promise.all([
    prisma.application.count({ where: { userId: demoUser.id } }),
    prisma.stageHistory.count({ where: { application: { userId: demoUser.id } } }),
    prisma.contact.count({ where: { application: { userId: demoUser.id } } }),
    prisma.reminder.count({ where: { application: { userId: demoUser.id } } }),
    prisma.shareLink.count({ where: { userId: demoUser.id } }),
  ]);

  const byStatus = await prisma.application.groupBy({
    by: ["status"],
    where: { userId: demoUser.id },
    _count: { _all: true },
    orderBy: { status: "asc" },
  });

  console.log("\nSeed complete.\n");
  console.log(`  demo account    ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`  other account   ${OTHER_EMAIL} (2 applications, used to test isolation)\n`);
  console.log(`  applications    ${applications}`);
  console.log(`  stage history   ${stageHistory}`);
  console.log(`  contacts        ${contacts}`);
  console.log(`  reminders       ${reminders}`);
  console.log(`  share links     ${shareLinks}\n`);

  for (const row of byStatus) {
    console.log(`  ${row.status.padEnd(18)} ${row._count._all}`);
  }

  console.log(`\n  other tenant    ${otherUser.email}\n`);
}

main()
  .catch((error) => {
    console.error("\nSeed failed:\n", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
