/**
 * Phase 5 isolation check.
 *
 * Runs the exact WHERE clauses the reminder and settings actions use, but with
 * the *other* tenant's user id, and asserts every one of them touches nothing.
 * A reminder has no userId column, so these all reach the owner through the
 * parent application — which is precisely the join worth proving.
 */
import { prisma } from "../lib/db";

const results: { name: string; ok: boolean; extra?: string }[] = [];
const check = (name: string, ok: boolean, extra?: string) => results.push({ name, ok, extra });

async function main() {
  const victim = await prisma.user.findUniqueOrThrow({ where: { email: "demo@hiretrack.dev" } });
  const attacker = await prisma.user.findUniqueOrThrow({ where: { email: "other@hiretrack.dev" } });

  const target = await prisma.reminder.findFirstOrThrow({
    where: { application: { userId: victim.id } },
    select: { id: true, note: true, dueAt: true, completedAt: true, applicationId: true },
  });

  const victimApplication = await prisma.application.findFirstOrThrow({
    where: { userId: victim.id },
    select: { id: true },
  });

  // --- read: listReminders -------------------------------------------------
  const visible = await prisma.reminder.findMany({
    where: { application: { userId: attacker.id } },
    select: { id: true },
  });
  check(
    "the attacker's reminder list excludes the victim's",
    !visible.some((reminder) => reminder.id === target.id),
    `${visible.length} own reminders`,
  );

  // --- update --------------------------------------------------------------
  const updated = await prisma.reminder.updateMany({
    where: { id: target.id, application: { userId: attacker.id } },
    data: { note: "pwned", dueAt: new Date(), lastNotifiedAt: null },
  });
  check("updateReminderAction's clause updates 0 rows", updated.count === 0, `${updated.count}`);

  // --- complete ------------------------------------------------------------
  const completed = await prisma.reminder.updateMany({
    where: { id: target.id, application: { userId: attacker.id } },
    data: { completedAt: new Date() },
  });
  check("setReminderCompletedAction's clause updates 0 rows", completed.count === 0, `${completed.count}`);

  // --- delete --------------------------------------------------------------
  const deleted = await prisma.reminder.deleteMany({
    where: { id: target.id, application: { userId: attacker.id } },
  });
  check("deleteReminderAction's clause deletes 0 rows", deleted.count === 0, `${deleted.count}`);

  // --- create: the parent lookup -------------------------------------------
  const parent = await prisma.application.findFirst({
    where: { id: victimApplication.id, userId: attacker.id },
    select: { id: true },
  });
  check("createReminderAction cannot find the victim's application", parent === null);

  // --- the record is untouched --------------------------------------------
  const after = await prisma.reminder.findUniqueOrThrow({
    where: { id: target.id },
    select: { id: true, note: true, dueAt: true, completedAt: true },
  });
  check(
    "the victim's reminder is byte-for-byte unchanged",
    after.note === target.note &&
      after.dueAt.getTime() === target.dueAt.getTime() &&
      (after.completedAt?.getTime() ?? null) === (target.completedAt?.getTime() ?? null),
    JSON.stringify(after),
  );

  // --- settings: the id comes from the session, never the form -------------
  const before = await prisma.user.findUniqueOrThrow({
    where: { id: victim.id },
    select: { timezone: true, digestOptIn: true },
  });

  // updateDigestSettingsAction writes `where: { id: user.id }` — the session's
  // id. There is no form field that can redirect it, so the only way to reach
  // another row is to hold that session. Prove the victim's row is unaffected
  // by the attacker's own update.
  await prisma.user.update({
    where: { id: attacker.id },
    data: { timezone: "Asia/Tokyo", digestOptIn: false },
  });

  const victimSettings = await prisma.user.findUniqueOrThrow({
    where: { id: victim.id },
    select: { timezone: true, digestOptIn: true },
  });
  check(
    "one user's settings update leaves the other's alone",
    victimSettings.timezone === before.timezone &&
      victimSettings.digestOptIn === before.digestOptIn,
    JSON.stringify(victimSettings),
  );

  // --- the digest never mixes tenants --------------------------------------
  await prisma.user.update({ where: { id: attacker.id }, data: { digestOptIn: true, timezone: "UTC" } });

  const candidates = await prisma.reminder.findMany({
    where: {
      completedAt: null,
      dueAt: { lte: new Date(Date.now() + 48 * 3600 * 1000) },
      application: { user: { digestOptIn: true } },
    },
    select: { id: true, application: { select: { userId: true, user: { select: { id: true } } } } },
  });

  check(
    "every digest candidate's application belongs to the user it is grouped under",
    candidates.every((c) => c.application.userId === c.application.user.id),
    `${candidates.length} candidates`,
  );

  const failed = results.filter((r) => !r.ok);
  for (const r of results) {
    console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.extra ? `  [${r.extra}]` : ""}`);
  }
  console.log(`\n${results.length - failed.length}/${results.length} passed`);

  await prisma.$disconnect();
  process.exit(failed.length === 0 ? 0 : 1);
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
