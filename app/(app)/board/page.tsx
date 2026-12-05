import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Suspense } from "react";

import { PageHeader } from "@/components/app/page-header";
import { Board } from "@/components/board/board";
import type { BoardCardData } from "@/components/board/board-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { APPLICATION_STATUSES, STATUS_LABELS } from "@/lib/applications/constants";
import { requireUser } from "@/lib/auth/session";
import { listApplicationsForBoard } from "@/lib/data/applications";

export const metadata: Metadata = {
  title: "Board",
};

/**
 * The board is one query: every application, ordered by column then position.
 * `requireUser` scopes it, so there is no path here that reads another
 * tenant's cards.
 */
async function BoardData() {
  const user = await requireUser();
  const applications = await listApplicationsForBoard(user.id);

  const cards: BoardCardData[] = applications.map((application) => ({
    id: application.id,
    company: application.company,
    role: application.role,
    status: application.status,
    source: application.source,
    location: application.location,
    salaryMin: application.salaryMin,
    salaryMax: application.salaryMax,
    salaryCurrency: application.salaryCurrency,
    appliedAt: application.appliedAt,
    position: application.position,
    contactCount: application._count.contacts,
    reminderCount: application._count.reminders,
    matchScore: application.latestMatchResult?.score ?? null,
  }));

  return <Board initialCards={cards} />;
}

/** Column headings with placeholder cards, so the layout does not jump. */
function BoardSkeleton() {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {APPLICATION_STATUSES.map((status) => (
        <div key={status} className="flex w-[17.5rem] shrink-0 flex-col gap-3">
          <p className="border-b pb-2 text-sm font-medium text-muted-foreground">
            {STATUS_LABELS[status]}
          </p>
          <div className="flex flex-col gap-2 p-1.5">
            <Skeleton className="h-[5.5rem] w-full" />
            <Skeleton className="h-[5.5rem] w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function BoardPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Board"
        description="Drag a card by its handle, or use its menu, to move it between stages. Every move is written to that application's history."
        action={
          <Button asChild>
            <Link href="/applications/new">
              <Plus className="size-4" aria-hidden />
              New application
            </Link>
          </Button>
        }
      />

      <Suspense fallback={<BoardSkeleton />}>
        <BoardData />
      </Suspense>
    </div>
  );
}
