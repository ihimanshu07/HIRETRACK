import { ArrowUpRight, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/app/page-header";
import { Empty, Section } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import {
  APPLICATION_STATUSES,
  OPEN_STATUSES,
  STAGE_MARK,
  STATUS_LABELS,
} from "@/lib/applications/constants";
import { requireUser } from "@/lib/auth/session";
import { getUserPreferences } from "@/lib/data/users";
import { prisma } from "@/lib/db";
import { REMINDER_TYPE_LABELS } from "@/lib/reminders/constants";
import { endOfDayInZone, formatInZone, relativeDaysInZone } from "@/lib/time";

export const metadata: Metadata = {
  title: "Dashboard",
};

/**
 * One figure in the tally strip.
 *
 * The number leads and the label sits under it. A label above a figure is a
 * typographic eyebrow; below, it reads as a caption to the thing it names,
 * which is what it actually is.
 */
function Tally({ value, label, hint }: { value: number; label: string; hint: string }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-border bg-surface px-5 py-4">
      {/* The figure is the point of the card, so it gets the display face. */}
      <span className="display text-[2.5rem] leading-none">{value}</span>
      <span className="text-sm font-medium">{label}</span>
      <span className="text-xs text-faint">{hint}</span>
    </div>
  );
}

/**
 * Every query is scoped by `userId` from the verified session. There is no
 * code path here that reads an application without that filter.
 */
async function Figures() {
  const user = await requireUser();
  const preferences = await getUserPreferences(user.id);
  const now = new Date();
  const endOfToday = endOfDayInZone(now, preferences.timezone);

  const [total, active, offers, dueToday] = await Promise.all([
    prisma.application.count({ where: { userId: user.id } }),
    prisma.application.count({
      where: { userId: user.id, status: { in: [...OPEN_STATUSES] } },
    }),
    prisma.application.count({ where: { userId: user.id, status: "OFFER" } }),
    prisma.reminder.count({
      where: {
        application: { userId: user.id },
        completedAt: null,
        dueAt: { lt: endOfToday },
      },
    }),
  ]);

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Tally value={total} label="Applications" hint="All time" />
      <Tally value={active} label="Still open" hint="Not rejected" />
      <Tally value={offers} label="Offers" hint="On the table" />
      <Tally value={dueToday} label="Due today" hint="Overdue included" />
    </div>
  );
}

function FiguresSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[0, 1, 2, 3].map((key) => (
        <div
          key={key}
          className="flex flex-col gap-2 rounded-xl border border-border bg-surface px-5 py-4"
        >
          <Skeleton className="h-10 w-12" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

/** What the user has to do before the day is out. */
async function NeedsAttention() {
  const user = await requireUser();
  const preferences = await getUserPreferences(user.id);
  const now = new Date();

  const reminders = await prisma.reminder.findMany({
    where: {
      application: { userId: user.id },
      completedAt: null,
      dueAt: { lt: endOfDayInZone(now, preferences.timezone) },
    },
    select: {
      id: true,
      type: true,
      dueAt: true,
      note: true,
      application: { select: { id: true, company: true, role: true } },
    },
    orderBy: { dueAt: "asc" },
    take: 6,
  });

  return (
    <Section
      id="attention"
      title="Needs you today"
      action={
        <Link
          href="/reminders"
          className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          All reminders
        </Link>
      }
    >
      {reminders.length === 0 ? (
        <Empty
          action={
            <Button asChild size="sm" variant="outline">
              <Link href="/applications">Open an application</Link>
            </Button>
          }
        >
          Nothing is due. When you add a reminder to an application it shows up
          here, and in one email each morning.
        </Empty>
      ) : (
        <ul className="divide-y">
          {reminders.map((reminder) => {
            const overdue = reminder.dueAt < now;

            return (
              <li key={reminder.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2.5">
                <Link
                  href={`/applications/${reminder.application.id}`}
                  className="text-sm font-medium underline-offset-4 hover:underline"
                >
                  {reminder.application.company}
                </Link>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {reminder.note ?? REMINDER_TYPE_LABELS[reminder.type]}
                </span>
                <span
                  className={
                    overdue ? "text-sm font-medium text-destructive" : "text-sm text-muted-foreground"
                  }
                >
                  {relativeDaysInZone(reminder.dueAt, now, preferences.timezone)}
                </span>
                {/*
                  The exact timestamp is desktop only. On a phone it is 160
                  fixed pixels competing with three other things on a 390px
                  screen, and it pushed the whole panel off the edge. The
                  relative time beside it — "today", "5 days ago" — is the
                  part this panel exists to show; the full date is one tap
                  away on the reminders page.
                */}
                <span className="hidden w-40 shrink-0 text-right text-xs whitespace-nowrap text-faint sm:block">
                  {formatInZone(reminder.dueAt, preferences.timezone)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/**
 * The funnel, as proportional bars.
 *
 * This is the one place the stage ramp shows itself as a whole, and the only
 * decoration in the product that earns its ink: the shape of the bars is the
 * answer to "how is this going".
 */
async function Funnel() {
  const user = await requireUser();

  const grouped = await prisma.application.groupBy({
    by: ["status"],
    where: { userId: user.id },
    _count: { _all: true },
  });

  const counts = new Map<ApplicationStatus, number>(
    grouped.map((row) => [row.status, row._count._all]),
  );
  const widest = Math.max(1, ...counts.values());
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);

  return (
    <Section
      id="funnel"
      title="Where everything stands"
      action={
        <Link
          href="/board"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          Open the board
          <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      }
    >
      {total === 0 ? (
        <Empty
          action={
            <Button asChild size="sm">
              <Link href="/applications/new">
                <Plus className="size-4" aria-hidden />
                Add your first application
              </Link>
            </Button>
          }
        >
          Your board is empty. Add somewhere you have applied — or somewhere you
          only intend to — and it lands in the first column.
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {APPLICATION_STATUSES.map((status) => {
            const count = counts.get(status) ?? 0;

            return (
              <li key={status} className="flex items-center gap-3 text-sm">
                <span className="w-36 shrink-0 truncate">{STATUS_LABELS[status]}</span>
                <span className="h-2 min-w-0 flex-1 rounded-full bg-raised">
                  <span
                    className={`block h-full rounded-full ${STAGE_MARK[status]}`}
                    style={{ width: `${(count / widest) * 100}%` }}
                  />
                </span>
                <span className="w-8 shrink-0 text-right text-muted-foreground">{count}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

export default function DashboardPage() {
  return (
    <div className="flex flex-col gap-7">
      {/*
        No time-of-day greeting: the server would have to guess the user's
        clock to say "afternoon", and a dashboard that greets you wrongly is
        worse than one that does not greet you at all.
      */}
      <PageHeader
        title="Your search"
        description="Everything you are tracking, and what needs you before the day is out."
        action={
          <Button asChild>
            <Link href="/applications/new">
              <Plus className="size-4" aria-hidden />
              New application
            </Link>
          </Button>
        }
      />

      <Suspense fallback={<FiguresSkeleton />}>
        <Figures />
      </Suspense>

      {/*
        `[&>*]:min-w-0`: a grid item defaults to `min-width: auto`, so content
        that refuses to shrink widens the track instead of being constrained
        by it — which is how a single long row inside one of these panels can
        push the whole page sideways on a phone.
      */}
      <div className="grid gap-5 [&>*]:min-w-0 lg:grid-cols-2">
        <Suspense fallback={<Skeleton className="h-56 w-full" />}>
          <NeedsAttention />
        </Suspense>

        <Suspense fallback={<Skeleton className="h-56 w-full" />}>
          <Funnel />
        </Suspense>
      </div>
    </div>
  );
}
