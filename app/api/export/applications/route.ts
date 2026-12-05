import { NextResponse, type NextRequest } from "next/server";

import { SOURCE_LABELS, STATUS_LABELS } from "@/lib/applications/constants";
import { requireUser } from "@/lib/auth/session";
import { buildApplicationWhere } from "@/lib/data/applications";
import { getUserPreferences } from "@/lib/data/users";
import { prisma } from "@/lib/db";
import { csvDocument, csvFilename } from "@/lib/export/csv";
import { localDateParts } from "@/lib/time";
import { parseApplicationFilters } from "@/lib/validations/filters";

/**
 * Every application as a spreadsheet.
 *
 * A route handler rather than a server action, because this is one of the
 * few things in HireTrack that genuinely is an HTTP response: a file with a
 * content type and a filename, which the browser saves. A server action
 * returns a value to React and cannot hand over a download.
 *
 * It is still fully authenticated. `requireUser()` reads the session the
 * same way every page does, and the owner goes into the WHERE clause rather
 * than being compared afterwards, so there is no id in this request that
 * could name somebody else's data — the URL carries filters and nothing
 * else.
 *
 * The filters are the same ones the list page uses, parsed by the same
 * function, so the file you download is the list you were looking at.
 */

/**
 * Dates as ISO days in the user's own zone.
 *
 * `YYYY-MM-DD` rather than "5 Dec 2026", because a spreadsheet sorts an ISO
 * date correctly as text and parses it as a date in every locale, while a
 * written-out month sorts alphabetically and imports as a string half the
 * time.
 *
 * Built from the parts rather than by slicing a formatted string: the
 * formatted form is localised, and cutting ten characters off "Sep 7, 2026"
 * produces "Sep 7, 202".
 */
function day(value: Date | null, timeZone: string): string {
  if (!value) {
    return "";
  }

  const { year, month, day: dayOfMonth } = localDateParts(value, timeZone);

  return `${year}-${String(month).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`;
}

const HEADER = [
  "Company",
  "Role",
  "Stage",
  "Source",
  "Location",
  "Job URL",
  "Salary min",
  "Salary max",
  "Currency",
  "Applied",
  "Added",
  "Last changed",
  "Resume version",
  "Match score",
  "Contacts",
  "Reminders",
  "Notes",
] as const;

export async function GET(request: NextRequest) {
  const user = await requireUser();

  const filters = parseApplicationFilters(
    Object.fromEntries(request.nextUrl.searchParams.entries()),
  );

  const preferences = await getUserPreferences(user.id);
  const timeZone = preferences.timezone;

  const applications = await prisma.application.findMany({
    where: buildApplicationWhere(user.id, filters, timeZone),
    select: {
      company: true,
      role: true,
      status: true,
      source: true,
      location: true,
      jobUrl: true,
      salaryMin: true,
      salaryMax: true,
      salaryCurrency: true,
      appliedAt: true,
      createdAt: true,
      updatedAt: true,
      resumeVersion: true,
      notes: true,
      latestMatchResult: { select: { score: true } },
      _count: { select: { contacts: true, reminders: true } },
    },
    /*
     * Company then role, not "most recently changed". A spreadsheet is read
     * and sorted by its owner; handing it over in an order that encodes
     * something invisible is a worse starting point than alphabetical.
     */
    orderBy: [{ company: "asc" }, { role: "asc" }],
  });

  const rows: unknown[][] = [
    [...HEADER],
    ...applications.map((application) => [
      application.company,
      application.role,
      STATUS_LABELS[application.status],
      SOURCE_LABELS[application.source],
      application.location ?? "",
      application.jobUrl ?? "",
      application.salaryMin ?? "",
      application.salaryMax ?? "",
      application.salaryCurrency ?? "",
      day(application.appliedAt, timeZone),
      day(application.createdAt, timeZone),
      day(application.updatedAt, timeZone),
      application.resumeVersion ?? "",
      application.latestMatchResult?.score ?? "",
      application._count.contacts,
      application._count.reminders,
      application.notes ?? "",
    ]),
  ];

  const filename = csvFilename("hiretrack-applications");

  return new NextResponse(csvDocument(rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      /*
       * Never cached, anywhere. This is personal data on a URL that differs
       * between users only by the session cookie, so a shared cache keying
       * on the URL alone would be a data leak.
       */
      "cache-control": "no-store, private",
    },
  });
}
