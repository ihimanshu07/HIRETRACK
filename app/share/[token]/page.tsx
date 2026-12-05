import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/skeleton";

import { APPLICATION_STATUSES, STATUS_LABELS } from "@/lib/applications/constants";
import { getSharedBoard, recordShareView, type ShareFailure } from "@/lib/data/share";
import { formatDate } from "@/lib/format";

/**
 * Somebody else's board, read only.
 *
 * The only page in HireTrack that serves private data to a request with no
 * session. Four things follow from that, and all four are deliberate:
 *
 *   1. It is never indexed. A share link is unguessable, which is worth
 *      nothing if a crawler finds one and publishes it.
 *   2. It is never cached. Revoking has to take effect on the next request,
 *      so this route is dynamic and the response is `no-store`.
 *   3. It shows four columns and no more. What is excluded, and why, is
 *      documented on `getSharedBoard` — the query is narrow at the source
 *      rather than filtered here, so a column added to the private list
 *      cannot leak onto this page by accident.
 *   4. It says what it is. A viewer who was sent a link should be able to
 *      tell whose board it is and that they are seeing a subset.
 */

export const metadata: Metadata = {
  title: "Shared board",
  /*
   * `noindex, nofollow` and the archive directives together: the first two
   * keep it out of search results, the rest keep a cached copy out of the
   * places that keep copies after a page is gone.
   */
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noarchive: true, nosnippet: true },
  },
};

const FAILURE_COPY: Record<ShareFailure, { title: string; body: string }> = {
  unknown: {
    title: "This link does not open anything",
    body: "The address is not one we recognise. It may have been mistyped, or cut in half by whatever you copied it from — share links are long and break across lines easily.",
  },
  revoked: {
    title: "This link has been closed",
    body: "The person who shared it has since closed it. Ask them for a new one if you still need it.",
  },
  expired: {
    title: "This link has expired",
    body: "Share links can be given a lifetime when they are made, and this one has reached the end of its. Ask for a new one.",
  },
};

function Unavailable({ failure }: { failure: ShareFailure }) {
  const copy = FAILURE_COPY[failure];

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6 py-16">
      <h1 className="display text-3xl">{copy.title}</h1>
      <p className="prose-reading text-muted-foreground">{copy.body}</p>
      <p className="text-sm text-muted-foreground">
        <Link href="/" className="underline underline-offset-4">
          HireTrack
        </Link>{" "}
        keeps one honest record of a job search.
      </p>
    </main>
  );
}

/**
 * The shell renders immediately; the board streams into it.
 *
 * Under Cache Components a route that awaits `params` and then queries the
 * database cannot be prerendered at all, and the whole page would wait on
 * the query before a single byte was sent. Pushing both behind one Suspense
 * boundary means a visitor opening a link on a phone sees the page frame at
 * once and the list a moment later, rather than a white screen for the
 * length of a round trip.
 */
export default function SharedBoardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<Loading />}>
      <Board params={params} />
    </Suspense>
  );
}

/** The frame, with the list's place held. Matches the real layout's rhythm. */
function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-14">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-80 max-w-full" />
        <Skeleton className="h-5 w-full max-w-[34rem]" />
      </div>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-14 w-full" />
      </div>
    </main>
  );
}

async function Board({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await getSharedBoard(token);

  if (!result.ok) {
    return <Unavailable failure={result.failure} />;
  }

  const { board } = result;

  /*
   * Counted after the response, not before it. `after()` runs the write once
   * the page has been sent, so a viewer never waits on a counter and a
   * failing write cannot turn a working link into an error page.
   */
  after(() => recordShareView(token));

  const owner = board.ownerName?.trim();
  const byStage = APPLICATION_STATUSES.map((status) => ({
    status,
    items: board.applications.filter((application) => application.status === status),
  })).filter((group) => group.items.length > 0);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-14">
      <header className="flex flex-col gap-3">
        <h1 className="display text-[2.5rem] leading-tight">
          {owner ? `${owner}’s applications` : "A shared job search"}
        </h1>
        <p className="prose-reading max-w-[34rem] text-muted-foreground">
          {board.applications.length}{" "}
          {board.applications.length === 1 ? "application" : "applications"}, grouped
          by where each one has got to. This is a read-only view
          {board.label ? ` shared as “${board.label}”` : ""} — salary, notes and
          contacts are not part of it.
        </p>
      </header>

      {byStage.length === 0 ? (
        <p className="text-muted-foreground">
          There is nothing on this board yet.
        </p>
      ) : (
        <div className="flex flex-col gap-9">
          {byStage.map((group) => (
            <section key={group.status} className="flex flex-col gap-3">
              <div className="flex items-baseline gap-3 border-b border-border pb-2">
                <h2 className="font-sans text-sm font-medium">
                  {STATUS_LABELS[group.status]}
                </h2>
                <span className="text-xs tabular-nums text-muted-foreground">
                  {group.items.length}
                </span>
              </div>

              <ul className="flex flex-col">
                {group.items.map((application) => (
                  <li
                    key={application.id}
                    className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border/60 py-2.5 last:border-0"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium">{application.company}</p>
                      <p className="text-sm text-muted-foreground">{application.role}</p>
                    </div>

                    {/*
                      No stage badge on the row. Every row in this group is
                      at the stage the heading above it names, so the badge
                      would be the same word repeated down a column.
                    */}
                    <span className="shrink-0 text-xs whitespace-nowrap text-muted-foreground">
                      {application.appliedAt
                        ? `Applied ${formatDate(application.appliedAt)}`
                        : "Not applied yet"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <footer className="border-t border-border pt-5 text-xs text-muted-foreground">
        Shared from{" "}
        <Link href="/" className="underline underline-offset-4">
          HireTrack
        </Link>
        . The person who shared this can close the link at any time.
      </footer>
    </main>
  );
}
