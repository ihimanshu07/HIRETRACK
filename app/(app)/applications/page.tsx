import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus } from "lucide-react";

import { PageHeader } from "@/components/app/page-header";
import { Empty } from "@/components/app/section";
import { FilterBar } from "@/components/applications/filter-bar";
import { StatusBadge } from "@/components/applications/status-badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SOURCE_LABELS } from "@/lib/applications/constants";
import { requireUser } from "@/lib/auth/session";
import { countApplications, searchApplications } from "@/lib/data/applications";
import { getUserPreferences } from "@/lib/data/users";
import { formatDate, formatSalaryRange } from "@/lib/format";
import {
  filtersToSearchParams,
  hasActiveFilters,
  parseApplicationFilters,
} from "@/lib/validations/filters";

export const metadata: Metadata = {
  title: "Applications",
};

export default async function ApplicationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireUser();
  const filters = parseApplicationFilters(await searchParams);
  const filtering = hasActiveFilters(filters);

  const preferences = await getUserPreferences(user.id);

  /*
   * Two counts, because they answer different questions. `total` decides
   * whether this account has anything at all — which is a different empty
   * state from "nothing matches what you typed", and the two need different
   * words and a different way out.
   */
  const [applications, total] = await Promise.all([
    searchApplications(user.id, filters, preferences.timezone),
    countApplications(user.id),
  ]);

  const exportQuery = filtersToSearchParams(filters).toString();
  const exportHref = `/api/export/applications${exportQuery ? `?${exportQuery}` : ""}`;

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Applications"
        description={
          total === 0
            ? "Every role you are tracking will be listed here."
            : "Search, narrow by stage or source, and take the result away as a spreadsheet."
        }
        action={
          <div className="flex items-center gap-2">
            {total > 0 ? (
              <Button asChild variant="outline">
                {/*
                  A plain link, not a fetch-and-blob: the browser already
                  knows how to save a file the server labels as one, and
                  doing it by hand would lose the filename and the progress
                  the download manager shows.

                  `download` is a hint; the Content-Disposition header on the
                  route is what actually names the file.
                */}
                <a href={exportHref} download>
                  <Download className="size-4" aria-hidden />
                  Export CSV
                </a>
              </Button>
            ) : null}

            <Button asChild>
              <Link href="/applications/new">
                <Plus className="size-4" aria-hidden />
                New application
              </Link>
            </Button>
          </div>
        }
      />

      {total === 0 ? (
        <Empty
          action={
            <Button asChild variant="outline" size="sm">
              <Link href="/applications/new">Add an application</Link>
            </Button>
          }
        >
          Add a role you have applied to, or park one in Wishlist to apply
          later. The board, the reminders and the analytics are all built from
          these, so this is the only place you ever have to type.
        </Empty>
      ) : (
        <>
          <FilterBar total={applications.length} />

          {applications.length === 0 ? (
            <Empty
              action={
                <Button asChild variant="outline" size="sm">
                  <Link href="/applications">Clear the filters</Link>
                </Button>
              }
            >
              None of your {total} applications match that. The search looks at
              the company, the role, the location and your notes — a date range
              also rules out anything you have not applied to yet.
            </Empty>
          ) : (
            <div className="-mx-1 overflow-x-auto">
              <Table>
                <TableHeader>
                  {/* Column names are labels, not content: small and quiet. */}
                  <TableRow className="[&>th]:text-xs [&>th]:font-normal [&>th]:text-muted-foreground">
                    <TableHead>Company</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Stage</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead className="text-right">Salary</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {applications.map((application) => {
                    const salary = formatSalaryRange(
                      application.salaryMin,
                      application.salaryMax,
                      application.salaryCurrency,
                    );

                    return (
                      <TableRow key={application.id} className="border-border/70">
                        <TableCell className="font-medium">
                          {/*
                            The whole row is not a link: nesting interactive
                            content inside a link breaks keyboard and
                            screen-reader use, so the company name is the
                            single clear target.
                          */}
                          <Link
                            href={`/applications/${application.id}`}
                            className="underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                          >
                            {application.company}
                          </Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {application.role}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={application.status} />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {SOURCE_LABELS[application.source]}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {formatDate(application.appliedAt)}
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap text-muted-foreground">
                          {salary ?? "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {filtering ? (
            <p className="text-xs text-muted-foreground">
              The export takes these filters with it: the file holds the{" "}
              {applications.length}{" "}
              {applications.length === 1 ? "application" : "applications"} shown
              here, not all {total}.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
