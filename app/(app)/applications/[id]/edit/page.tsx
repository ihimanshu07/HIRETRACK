import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ApplicationForm } from "@/components/applications/application-form";
import { requireUser } from "@/lib/auth/session";
import { getApplication } from "@/lib/data/applications";
import { toDateInputValue } from "@/lib/format";

export const metadata: Metadata = {
  title: "Edit application",
};

export default async function EditApplicationPage({ params }: PageProps<"/applications/[id]/edit">) {
  const user = await requireUser();
  const { id } = await params;

  const application = await getApplication(id, user.id);

  // Someone else's id and a deleted id both land here, which is the point:
  // the response cannot be used to work out which.
  if (!application) {
    notFound();
  }

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {application.company} · {application.role}
        </h1>
        <p className="text-sm text-muted-foreground">
          Changing the status adds an entry to the timeline.
        </p>
      </header>

      <ApplicationForm
        applicationId={application.id}
        cancelHref={`/applications/${application.id}`}
        defaultValues={{
          company: application.company,
          role: application.role,
          status: application.status,
          source: application.source,
          jobUrl: application.jobUrl ?? "",
          location: application.location ?? "",
          salaryMin: application.salaryMin?.toString() ?? "",
          salaryMax: application.salaryMax?.toString() ?? "",
          salaryCurrency: application.salaryCurrency,
          resumeVersion: application.resumeVersion ?? "",
          jobDescription: application.jobDescription ?? "",
          notes: application.notes ?? "",
          appliedAt: toDateInputValue(application.appliedAt),
        }}
      />
    </div>
  );
}
