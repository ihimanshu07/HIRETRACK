import type { Metadata } from "next";

import { ApplicationForm } from "@/components/applications/application-form";
import { requireUser } from "@/lib/auth/session";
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
  notes: "",
  appliedAt: "",
};

export default async function NewApplicationPage() {
  await requireUser();

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">New application</h1>
        <p className="text-sm text-muted-foreground">
          Only the company and role are required; fill in the rest as you learn it.
        </p>
      </header>

      <ApplicationForm defaultValues={EMPTY} cancelHref="/applications" />
    </div>
  );
}
