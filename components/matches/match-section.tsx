import Link from "next/link";

import { Empty, Section } from "@/components/app/section";
import { MatchPanel } from "@/components/matches/match-panel";
import { MatchResultView } from "@/components/matches/match-result-view";
import { Button } from "@/components/ui/button";
import { getLatestMatch } from "@/lib/data/matches";
import { listResumes } from "@/lib/data/resumes";

/**
 * Resume Match, on an application.
 *
 * Reads are scoped to the signed-in user in their own WHERE clauses — the
 * `userId` is passed down from the page's `requireUser()`, never taken from
 * the URL.
 */
export async function MatchSection({
  applicationId,
  userId,
  jobDescription,
}: {
  applicationId: string;
  userId: string;
  /**
   * The description stored on the application, from a job-link import or
   * typed into the form. Used when no match has been run yet, so importing a
   * link and then scoring it does not mean pasting the posting a second time.
   */
  jobDescription: string | null;
}) {
  const [resumes, latest] = await Promise.all([
    listResumes(userId),
    getLatestMatch(userId, applicationId),
  ]);

  if (resumes.length === 0) {
    return (
      <Section
        id="match"
        title="Resume match"
        description="Score this job against one of your resumes."
      >
        <Empty
          action={
            <Button asChild size="sm">
              <Link href="/resumes">Add a resume</Link>
            </Button>
          }
        >
          You have no saved resumes yet. Add one — upload a PDF or DOCX, or
          paste the text — and you can check it against this job.
        </Empty>
      </Section>
    );
  }

  /*
   * Default to the resume that produced the last result for this job, so
   * re-running after an edit compares like with like. Falls back to the most
   * recent resume, which `listResumes` already orders first.
   */
  const previousResumeStillExists =
    latest?.resumeVersionId !== null &&
    resumes.some((resume) => resume.id === latest?.resumeVersionId);

  const defaultResumeId =
    previousResumeStillExists && latest?.resumeVersionId
      ? latest.resumeVersionId
      : resumes[0].id;

  return (
    <Section
      id="match"
      title="Resume match"
      description={
        latest
          ? undefined
          : jobDescription
            ? "The description saved on this application is below. Pick a resume to score it. The score is worked out here, on your own data, with no model involved."
            : "Paste the job description and pick a resume. The score is worked out here, on your own data, with no model involved."
      }
    >
      <MatchPanel
        applicationId={applicationId}
        resumes={resumes.map((resume) => ({ id: resume.id, name: resume.name }))}
        defaultResumeId={defaultResumeId}
        /*
         * Pre-filled on a re-run so an edit means changing a line, not
         * finding and pasting the posting again. The last result wins over
         * the application's own copy: it is what the visible score was
         * computed from, and showing anything else would misrepresent it.
         */
        initialJobDescription={latest?.jobDescription ?? jobDescription ?? ""}
        hasResult={latest !== null}
      >
        {latest ? <MatchResultView match={latest} /> : null}
      </MatchPanel>
    </Section>
  );
}
