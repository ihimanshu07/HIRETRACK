"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { runMatchAction } from "@/lib/actions/matches";
import {
  MAX_JOB_DESCRIPTION_CHARS,
  MIN_JOB_DESCRIPTION_CHARS,
} from "@/lib/matching/constants";

type ResumeOption = { id: string; name: string };
type Errors = Partial<Record<"jobDescription" | "resumeVersionId", string>>;

/**
 * Paste a job description, pick a resume, get a score.
 *
 * The textarea is the whole interface — a job description arrives on the
 * clipboard, so the fastest path is a box that is already focused-looking
 * and large enough to paste into without feeling cramped.
 *
 * The character counter only appears once the text is long enough to be
 * near a limit. A counter sitting at "0 / 10,000" before anyone has typed
 * is a rule being announced rather than a limit being approached.
 */
export function MatchForm({
  applicationId,
  resumes,
  defaultResumeId,
  initialJobDescription,
  onDone,
}: {
  applicationId: string;
  resumes: ResumeOption[];
  defaultResumeId: string;
  initialJobDescription: string;
  onDone?: () => void;
}) {
  const [jobDescription, setJobDescription] = useState(initialJobDescription);
  const [resumeVersionId, setResumeVersionId] = useState(defaultResumeId);
  const [errors, setErrors] = useState<Errors>({});
  const [isPending, startTransition] = useTransition();

  const length = jobDescription.trim().length;
  const tooLong = length > MAX_JOB_DESCRIPTION_CHARS;
  // Shown from 75% of the cap, and whenever the text is over it.
  const showCount = length > MAX_JOB_DESCRIPTION_CHARS * 0.75;

  const submit = () => {
    setErrors({});

    if (length < MIN_JOB_DESCRIPTION_CHARS) {
      setErrors({
        jobDescription: `Paste a bit more — at least ${MIN_JOB_DESCRIPTION_CHARS} characters.`,
      });

      return;
    }

    if (tooLong) {
      setErrors({
        jobDescription: `That is ${length.toLocaleString()} characters. Trim it to ${MAX_JOB_DESCRIPTION_CHARS.toLocaleString()} — the requirements are the part that matters.`,
      });

      return;
    }

    startTransition(async () => {
      const result = await runMatchAction({
        applicationId,
        resumeVersionId,
        jobDescription: jobDescription.trim(),
      });

      if (result.ok) {
        toast.success(`Scored ${result.data.score} out of 100`);
        onDone?.();

        return;
      }

      if (result.fieldErrors) {
        setErrors(result.fieldErrors as Errors);

        return;
      }

      toast.error(result.message ?? "The match could not be run.");
    });
  };

  return (
    <FieldGroup>
      <Field data-invalid={errors.jobDescription ? true : undefined}>
        <FieldLabel htmlFor="job-description">Job description</FieldLabel>
        <Textarea
          id="job-description"
          value={jobDescription}
          onChange={(event) => setJobDescription(event.target.value)}
          rows={10}
          disabled={isPending}
          aria-invalid={errors.jobDescription ? true : undefined}
          aria-describedby="job-description-hint"
          placeholder="Paste the posting here — requirements, responsibilities, the lot."
        />
        <p id="job-description-hint" className="text-xs text-muted-foreground">
          {showCount ? (
            <span className={tooLong ? "text-destructive" : undefined}>
              {length.toLocaleString()} of {MAX_JOB_DESCRIPTION_CHARS.toLocaleString()}{" "}
              characters.{" "}
            </span>
          ) : null}
          The score is worked out on this server, against your own saved
          resume. No model takes part in it.
        </p>
        {errors.jobDescription ? <FieldError>{errors.jobDescription}</FieldError> : null}
      </Field>

      <Field data-invalid={errors.resumeVersionId ? true : undefined}>
        <FieldLabel htmlFor="resume-version">Resume</FieldLabel>
        <Select
          value={resumeVersionId}
          onValueChange={setResumeVersionId}
          disabled={isPending}
        >
          <SelectTrigger id="resume-version" className="w-full sm:w-72">
            <SelectValue placeholder="Choose a resume" />
          </SelectTrigger>
          <SelectContent>
            {resumes.map((resume) => (
              <SelectItem key={resume.id} value={resume.id}>
                {resume.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.resumeVersionId ? <FieldError>{errors.resumeVersionId}</FieldError> : null}
      </Field>

      <div className="flex items-center gap-3">
        <Button onClick={submit} disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Scoring…
            </>
          ) : (
            <>
              <Sparkles className="size-4" aria-hidden />
              Check match
            </>
          )}
        </Button>
      </div>
    </FieldGroup>
  );
}
