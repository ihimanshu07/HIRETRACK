import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/app/page-header";
import { Section } from "@/components/app/section";
import { ResumeList } from "@/components/resumes/resume-list";
import { ResumeUpload } from "@/components/resumes/resume-upload";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { listResumes } from "@/lib/data/resumes";
import { MAX_RESUME_BYTES, formatBytes } from "@/lib/resumes/constants";

export const metadata: Metadata = {
  title: "Resumes",
};

/**
 * The resume library.
 *
 * Every query is scoped by the verified session's `userId`, and the list
 * deliberately does not select the resume text — it is read only by the
 * scorer, one resume at a time, so it never reaches the browser at all.
 */
async function ResumesData() {
  const user = await requireUser();
  const resumes = await listResumes(user.id);

  return (
    <>
      <Section
        id="library"
        title="Saved resumes"
        description={
          resumes.length === 0
            ? undefined
            : "Each one can be checked against any job description from the application it belongs to."
        }
        action={<ResumeUpload hasResumes={resumes.length > 0} />}
      >
        <ResumeList
          resumes={resumes.map((resume) => ({
            id: resume.id,
            name: resume.name,
            source: resume.source,
            fileName: resume.fileName,
            charCount: resume.charCount,
            createdAt: resume.createdAt,
            matchCount: resume._count.matches,
          }))}
        />
      </Section>

      <Section id="about" title="How this works">
        <div className="flex max-w-prose flex-col gap-3 text-sm text-muted-foreground">
          <p>
            Upload a PDF or DOCX up to {formatBytes(MAX_RESUME_BYTES)} and the text is read out
            of it on the server. The file itself is not stored — only the words, which is all
            the matcher needs.
          </p>
          <p>
            A scanned resume is an image with no text in it, so nothing can be read from one.
            Paste the text instead; the result is identical.
          </p>
          <p>
            Your resume text is never written to a log and is never sent anywhere outside this
            app. Scoring runs here, on your own data.
          </p>
        </div>
      </Section>
    </>
  );
}

export default function ResumesPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-7">
      <PageHeader
        title="Resumes"
        description="Keep a few versions, then check any of them against a job description."
      />

      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <ResumesData />
      </Suspense>
    </div>
  );
}
