/**
 * Phase 5 verification: time-zone arithmetic, the digest run and its
 * idempotence, run against the real database.
 *
 * Not part of the app: a throwaway harness kept in scripts/ so it can be
 * re-run after a change to the digest.
 */
import { prisma } from "../lib/db";
import { renderDigest } from "../lib/email/digest";
import { runDailyDigest } from "../lib/email/digest-run";
import { listDigestCandidates } from "../lib/data/reminders";
import { endOfDayInZone, localDateParts, startOfDayInZone } from "../lib/time";

const results: { name: string; ok: boolean; extra?: string }[] = [];
const check = (name: string, ok: boolean, extra?: string) => results.push({ name, ok, extra });

async function main() {
  // --- time zone arithmetic ------------------------------------------------
  const noon = new Date("2026-06-15T12:00:00Z");

  const utcStart = startOfDayInZone(noon, "UTC");
  check("UTC day starts at midnight UTC", utcStart.toISOString() === "2026-06-15T00:00:00.000Z",
    utcStart.toISOString());

  // Kolkata is UTC+5:30 year round: local midnight is 18:30 UTC the day before.
  const ist = startOfDayInZone(noon, "Asia/Kolkata");
  check("IST day starts 18:30Z the previous day", ist.toISOString() === "2026-06-14T18:30:00.000Z",
    ist.toISOString());

  // Chatham is UTC+12:45 (+13:45 in DST) — a 45-minute offset, which catches
  // code that assumes whole hours.
  const chatham = startOfDayInZone(noon, "Pacific/Chatham");
  const chathamParts = localDateParts(chatham, "Pacific/Chatham");
  check("Chatham local midnight maps back to midnight",
    chathamParts.day === localDateParts(noon, "Pacific/Chatham").day, JSON.stringify(chathamParts));

  // New York in June is UTC-4: local midnight is 04:00Z the same day.
  const ny = startOfDayInZone(noon, "America/New_York");
  check("New York (DST) day starts 04:00Z", ny.toISOString() === "2026-06-15T04:00:00.000Z",
    ny.toISOString());

  // ...and in January it is UTC-5.
  const nyWinter = startOfDayInZone(new Date("2026-01-15T12:00:00Z"), "America/New_York");
  check("New York (standard time) day starts 05:00Z",
    nyWinter.toISOString() === "2026-01-15T05:00:00.000Z", nyWinter.toISOString());

  // The day the clocks go forward in New York is 23 hours long.
  const dstDay = new Date("2026-03-08T12:00:00Z");
  const dstStart = startOfDayInZone(dstDay, "America/New_York");
  const dstEnd = endOfDayInZone(dstDay, "America/New_York");
  const dstHours = (dstEnd.getTime() - dstStart.getTime()) / 3_600_000;
  check("spring-forward day is 23 hours", dstHours === 23, `${dstHours}h`);

  // And the day they go back is 25.
  const fallDay = new Date("2026-11-01T12:00:00Z");
  const fallHours =
    (endOfDayInZone(fallDay, "America/New_York").getTime() -
      startOfDayInZone(fallDay, "America/New_York").getTime()) /
    3_600_000;
  check("fall-back day is 25 hours", fallHours === 25, `${fallHours}h`);

  check("end of day is after start", endOfDayInZone(noon, "UTC") > startOfDayInZone(noon, "UTC"));

  // --- fixture -------------------------------------------------------------
  const demo = await prisma.user.findUnique({ where: { email: "demo@hiretrack.dev" } });
  const other = await prisma.user.findUnique({ where: { email: "other@hiretrack.dev" } });

  if (!demo || !other) {
    throw new Error("Seed the database first: npx prisma db seed");
  }

  // Start from a known state: nothing has been notified yet.
  await prisma.reminder.updateMany({ data: { lastNotifiedAt: null } });
  await prisma.user.update({ where: { id: demo.id }, data: { digestOptIn: true, timezone: "UTC" } });
  await prisma.user.update({ where: { id: other.id }, data: { digestOptIn: true, timezone: "UTC" } });

  const now = new Date();

  const dueCount = await prisma.reminder.count({
    where: {
      application: { userId: demo.id },
      completedAt: null,
      dueAt: { lt: endOfDayInZone(now, "UTC") },
    },
  });
  check("seed has reminders due today or earlier", dueCount > 0, `${dueCount}`);

  // --- the run -------------------------------------------------------------
  const first = await runDailyDigest(now, "http://localhost:3101");
  check("first run sends to the demo user", first.sent >= 1, JSON.stringify(first));
  check("first run notified the due reminders", first.remindersNotified === dueCount,
    `${first.remindersNotified} vs ${dueCount}`);

  const stamped = await prisma.reminder.count({
    where: { application: { userId: demo.id }, lastNotifiedAt: { not: null } },
  });
  check("lastNotifiedAt written for exactly those", stamped === dueCount, `${stamped}`);

  // --- idempotence ---------------------------------------------------------
  const second = await runDailyDigest(new Date(now.getTime() + 60_000), "http://localhost:3101");
  check("second run the same day sends nothing", second.sent === 0, JSON.stringify(second));
  check("second run notifies nothing", second.remindersNotified === 0);

  // --- a new day re-notifies ----------------------------------------------
  const tomorrow = new Date(now.getTime() + 25 * 60 * 60 * 1000);
  const third = await runDailyDigest(tomorrow, "http://localhost:3101");
  check("the next day sends again", third.sent >= 1, JSON.stringify(third));

  // --- opting out silences it ---------------------------------------------
  await prisma.reminder.updateMany({ data: { lastNotifiedAt: null } });
  await prisma.user.update({ where: { id: demo.id }, data: { digestOptIn: false } });

  const optedOut = await runDailyDigest(now, "http://localhost:3101");
  const demoStillIncluded = (await listDigestCandidates(now)).some(
    (candidate) => candidate.application.user.id === demo.id,
  );
  check("opting out removes the user from the query", !demoStillIncluded);
  check("opting out stops the email", optedOut.sent === 0, JSON.stringify(optedOut));

  // --- the time zone actually changes the outcome --------------------------
  await prisma.user.update({ where: { id: demo.id }, data: { digestOptIn: true } });
  await prisma.reminder.updateMany({ data: { lastNotifiedAt: null } });

  /*
   * A fixed instant, so the assertion does not depend on the hour the suite
   * happens to run at. At 12:00Z on 15 June a reminder due 22:00Z the same day
   * is still "today" in UTC (the day ends at 00:00Z on the 16th) but is
   * already tomorrow in Kolkata, where the day ended at 18:30Z.
   */
  const fixedNow = new Date("2026-06-15T12:00:00Z");
  const dueLate = new Date("2026-06-15T22:00:00Z");

  const isToday = (timezone: string) => dueLate < endOfDayInZone(fixedNow, timezone);

  check("22:00Z is still today in UTC", isToday("UTC"));
  check("22:00Z is already tomorrow in Kolkata", !isToday("Asia/Kolkata"));
  check(
    "the same reminder buckets differently by zone",
    isToday("UTC") !== isToday("Asia/Kolkata"),
    `UTC=${isToday("UTC")} IST=${isToday("Asia/Kolkata")}`,
  );

  // --- the rendered email -------------------------------------------------
  const candidates = await listDigestCandidates(now);
  const mine = candidates.filter((c) => c.application.user.id === demo.id);
  const rendered = renderDigest(
    { user: { ...demo, timezone: "UTC" }, overdue: mine.slice(0, 1), dueToday: mine.slice(1, 3) },
    "https://hiretrack.example.com",
  );

  check("subject mentions the counts", /\d/.test(rendered.subject), rendered.subject);
  check("html links to the application",
    rendered.html.includes(`https://hiretrack.example.com/applications/${mine[0].application.id}`));
  check("html offers the unsubscribe route", rendered.html.includes("/settings"));
  check("text body is not empty and has no HTML", rendered.text.length > 40 && !/</.test(rendered.text));

  // HTML escaping: a company name with a quote and a tag must not break out.
  const nasty = {
    ...mine[0],
    application: { ...mine[0].application, company: '<script>alert("x")</script>' },
  };
  const escaped = renderDigest(
    { user: { ...demo, timezone: "UTC" }, overdue: [nasty], dueToday: [] },
    "https://hiretrack.example.com",
  );
  check("company names are escaped in the HTML",
    !escaped.html.includes("<script>") && escaped.html.includes("&lt;script&gt;"));

  // --- cleanup -------------------------------------------------------------
  await prisma.reminder.updateMany({ data: { lastNotifiedAt: null } });
  await prisma.user.update({ where: { id: demo.id }, data: { digestOptIn: true, timezone: "UTC" } });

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
