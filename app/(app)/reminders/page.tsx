import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import { ReminderList, type ReminderListRow } from "@/components/reminders/reminder-list";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { listReminders } from "@/lib/data/reminders";
import { getUserPreferences } from "@/lib/data/users";
import { endOfDayInZone } from "@/lib/time";

export const metadata: Metadata = {
  title: "Reminders",
};

type Buckets = {
  overdue: ReminderListRow[];
  today: ReminderListRow[];
  upcoming: ReminderListRow[];
  done: ReminderListRow[];
};

/**
 * Buckets match what the daily email says: "overdue" and "due today" are the
 * two the digest sends, computed against the same end-of-day-in-zone boundary,
 * so the page and the email never disagree about what today means.
 */
function bucket(reminders: ReminderListRow[], now: Date, timezone: string): Buckets {
  const endOfToday = endOfDayInZone(now, timezone);

  const buckets: Buckets = { overdue: [], today: [], upcoming: [], done: [] };

  for (const reminder of reminders) {
    if (reminder.completedAt) {
      buckets.done.push(reminder);
    } else if (reminder.dueAt < now) {
      buckets.overdue.push(reminder);
    } else if (reminder.dueAt < endOfToday) {
      buckets.today.push(reminder);
    } else {
      buckets.upcoming.push(reminder);
    }
  }

  return buckets;
}

function Group({
  id,
  title,
  description,
  reminders,
  emptyMessage,
  timeZone,
}: {
  id: string;
  title: string;
  description: string;
  reminders: ReminderListRow[];
  emptyMessage: string;
  timeZone: string;
}) {
  return (
    <Section
      id={id}
      title={title}
      description={description}
      action={<span className="text-xs text-muted-foreground">{reminders.length}</span>}
    >
      <ReminderList reminders={reminders} emptyMessage={emptyMessage} timeZone={timeZone} />
    </Section>
  );
}

async function RemindersData() {
  const user = await requireUser();

  const [reminders, preferences] = await Promise.all([
    listReminders(user.id),
    getUserPreferences(user.id),
  ]);

  const groups = bucket(reminders, new Date(), preferences.timezone);

  return (
    <div className="flex flex-col gap-10">
      <Group
        id="reminders-overdue"
        timeZone={preferences.timezone}
        title="Overdue"
        description="Past due and still open. These lead the daily email."
        reminders={groups.overdue}
        emptyMessage="Nothing overdue."
      />
      <Group
        id="reminders-today"
        timeZone={preferences.timezone}
        title="Due today"
        description="Due before the end of today in your time zone."
        reminders={groups.today}
        emptyMessage="Nothing due today."
      />
      <Group
        id="reminders-upcoming"
        timeZone={preferences.timezone}
        title="Upcoming"
        description="Everything else still open."
        reminders={groups.upcoming}
        emptyMessage="No upcoming reminders."
      />
      <Group
        id="reminders-done"
        timeZone={preferences.timezone}
        title="Done"
        description="Completed reminders, kept for the record."
        reminders={groups.done}
        emptyMessage="Nothing completed yet."
      />
    </div>
  );
}

function RemindersSkeleton() {
  return (
    <div className="flex flex-col gap-10">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-36 w-full" />
      ))}
    </div>
  );
}

export default function RemindersPage() {
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Reminders"
        description="Add a reminder from any application. Anything overdue or due today is emailed to you once a day."
      />

      <Suspense fallback={<RemindersSkeleton />}>
        <RemindersData />
      </Suspense>
    </div>
  );
}
