"use client";

import { useState } from "react";
import { toast } from "sonner";

import { ApplicationForm } from "@/components/applications/application-form";
import { JobUrlImport, type ResumeChoice } from "@/components/applications/job-url-import";
import type { ImportedJob } from "@/lib/actions/job-import";
import { runMatchAction } from "@/lib/actions/matches";
import type { ApplicationFormInput } from "@/lib/validations/application";

/**
 * The new-application screen: an importer above a form.
 *
 * A client component only because the two halves have to talk — the page
 * itself is still a server component that reads the session and the resume
 * list. What passes between them is the prefill and the resume the user
 * picked, which is the whole reason this wrapper exists.
 *
 * The form is remounted with a new key on each import rather than being
 * reset field by field. React Hook Form takes its values from
 * `defaultValues` at mount, so a key change is the honest way to say "these
 * are different values now", and it cannot leave half of a previous
 * extraction behind. The panel says plainly that fetching replaces the form,
 * because this does discard anything already typed.
 */
export function NewApplication({
  resumes,
  defaultValues,
}: {
  resumes: readonly ResumeChoice[];
  defaultValues: ApplicationFormInput;
}) {
  const [values, setValues] = useState(defaultValues);
  const [generation, setGeneration] = useState(0);
  const [matchResumeId, setMatchResumeId] = useState<string | undefined>(undefined);

  const onImported = (imported: ImportedJob, resumeVersionId?: string) => {
    setValues(imported.prefill);
    setMatchResumeId(resumeVersionId);
    setGeneration((current) => current + 1);
  };

  /**
   * Record the match the preview showed, now that there is an application to
   * hang it on.
   *
   * Deliberately not fatal. The application has already been created and the
   * user is on their way to it; a failed scoring run is worth a line of
   * explanation, not an error that makes them think the save did not work.
   * The description is saved on the application either way, so the match can
   * be run again from there with one click.
   */
  const onCreated = async (id: string) => {
    const jobDescription = values.jobDescription?.trim();

    if (!matchResumeId || !jobDescription) {
      return;
    }

    const result = await runMatchAction({
      applicationId: id,
      resumeVersionId: matchResumeId,
      jobDescription,
    });

    if (result.ok) {
      toast.success(`Matched — ${result.data.score} out of 100`);
      return;
    }

    toast.message("Saved, but the match did not run", {
      description: result.message ?? "Run it again from the application.",
    });
  };

  return (
    <div className="flex flex-col gap-8">
      <JobUrlImport resumes={resumes} onImported={onImported} />

      <ApplicationForm
        key={generation}
        defaultValues={values}
        cancelHref="/applications"
        onCreated={onCreated}
      />
    </div>
  );
}
