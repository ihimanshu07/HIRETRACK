import { ExternalLink, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import { ContactsSection } from "@/components/applications/contacts-section";
import { DeleteApplicationDialog } from "@/components/applications/delete-application-dialog";
import { StageTimeline } from "@/components/applications/stage-timeline";
import { StatusBadge } from "@/components/applications/status-badge";
import { MatchSection } from "@/components/matches/match-section";
import { RemindersSection } from "@/components/reminders/reminders-section";
import { Button } from "@/components/ui/button";
import { SOURCE_LABELS } from "@/lib/applications/constants";
import { requireUser } from "@/lib/auth/session";
import { getApplication } from "@/lib/data/applications";
import { getUserPreferences } from "@/lib/data/users";
import { formatDate, formatSalaryRange } from "@/lib/format";

export async function generateMetadata({
  params,
}: PageProps<"/applications/[id]">): Promise<Metadata> {
  const user = await requireUser();
  const { id } = await params;
  const application = await getApplication(id, user.id);

  return {
    title: application ? `${application.company} — ${application.role}` : "Application",
  };
}

/**
 * One field of the record.
 *
 * Name above value, in a plain definition list — the shape a record actually
 * has. No boxes: nine bordered tiles for nine short strings is more container
 * than content.
 */
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-t py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

export default async function ApplicationDetailPage({
  params,
}: PageProps<"/applications/[id]">) {
  const user = await requireUser();
  const { id } = await params;

  const [application, preferences] = await Promise.all([
    getApplication(id, user.id),
    getUserPreferences(user.id),
  ]);

  if (!application) {
    notFound();
  }

  const salary = formatSalaryRange(
    application.salaryMin,
    application.salaryMax,
    application.salaryCurrency,
  );

  return (
    <div className="flex flex-col gap-9">
      <PageHeader
        title={application.company}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-foreground">{application.role}</span>
            <StatusBadge status={application.status} />
          </span>
        }
        action={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/applications/${application.id}/edit`}>
                <Pencil className="size-4" aria-hidden />
                Edit
              </Link>
            </Button>
            <DeleteApplicationDialog
              applicationId={application.id}
              label={`${application.company} — ${application.role}`}
            />
          </>
        }
      />

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-10">
          <Section id="details" title="The record">
            <dl className="grid gap-x-10 sm:grid-cols-2">
              <Field label="Source">{SOURCE_LABELS[application.source]}</Field>
              <Field label="Location">{application.location ?? "Not recorded"}</Field>
              <Field label="Applied on">
                {application.appliedAt ? formatDate(application.appliedAt) : "Not applied yet"}
              </Field>
              <Field label="Salary range">{salary ?? "Not recorded"}</Field>
              <Field label="Résumé version">
                {application.resumeVersion ? (
                  <code className="font-mono text-xs">{application.resumeVersion}</code>
                ) : (
                  "Not recorded"
                )}
              </Field>
              <Field label="Job posting">
                {application.jobUrl ? (
                  <a
                    href={application.jobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline underline-offset-4"
                  >
                    Open posting
                    <ExternalLink className="size-3" aria-hidden />
                  </a>
                ) : (
                  "Not recorded"
                )}
              </Field>
            </dl>

            {application.notes ? (
              <div className="flex flex-col gap-2 border-t pt-4">
                <h3 className="text-xs text-muted-foreground">Notes</h3>
                {/* whitespace-pre-line keeps the user's line breaks without rendering HTML. */}
                <p className="max-w-prose text-sm whitespace-pre-line">{application.notes}</p>
              </div>
            ) : null}
          </Section>

          <ContactsSection applicationId={application.id} contacts={application.contacts} />

          <MatchSection
            applicationId={application.id}
            userId={user.id}
            jobDescription={application.jobDescription}
          />

          <RemindersSection
            applicationId={application.id}
            reminders={application.reminders}
            timeZone={preferences.timezone}
          />
        </div>

        <Section
          id="timeline"
          title="History"
          description="Every stage change, oldest at the bottom."
        >
          <StageTimeline entries={application.stageHistory} />
        </Section>
      </div>
    </div>
  );
}
