import type { Metadata } from "next";

import { NewApplication } from "@/components/applications/new-application";
import { requireUser } from "@/lib/auth/session";
import { listResumes } from "@/lib/data/resumes";
import type { ApplicationFormInput } from "@/lib/validations/application";

export const metadata: Metadata = {
  title: "New application",
};

/** Blank strings, because the schema takes form input. */
const EMPTY: ApplicationFormInput = {
  company: "",
  role: "",
  status: "WISHLIST",
  source: "LINKEDIN",
  jobUrl: "",
  location: "",
  salaryMin: "",
  salaryMax: "",
  salaryCurrency: "USD",
  resumeVersion: "",
  jobDescription: "",
  notes: "",
  appliedAt: "",
};

export default async function NewApplicationPage() {
  const user = await requireUser();

  /*
   * Only the id and the name: the importer needs a dropdown, not the resume
   * text, and reading every document to render a select would be both slow
   * and more personal data in the payload than the page requires.
   */
  const resumes = (await listResumes(user.id)).map((resume) => ({
    id: resume.id,
    name: resume.name,
  }));

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">New application</h1>
        <p className="text-sm text-muted-foreground">
          Paste a job link to fill this in automatically, or type it yourself — only the
          company and role are required.
        </p>
      </header>

      <NewApplication resumes={resumes} defaultValues={EMPTY} />
    </div>
  );
}
