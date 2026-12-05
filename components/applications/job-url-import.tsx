"use client";

import { Link2, Loader2, Sparkles } from "lucide-react";
import { useState, useTransition } from "react";

import { SkillChips } from "@/components/matches/skill-chips";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { importJobAction, type ImportedJob } from "@/lib/actions/job-import";
import { scoreBand } from "@/lib/matching/bands";

/**
 * Paste a link, get a filled-in form.
 *
 * The panel is above the form rather than inside it because it is a
 * different kind of control: the form saves, this one reads. Keeping them
 * apart means the Fetch button can never be mistaken for Save, and the user
 * always sees what was extracted before anything is written down.
 *
 * Nothing here is automatic. The import prefills and the user still presses
 * Add — so a bad extraction costs an edit rather than putting a wrong card
 * on the board, which matters because the thing being read is a page we do
 * not control.
 */

/** No resume chosen. A Select cannot hold an empty string as a value. */
const NO_RESUME = "__none__";

export type ResumeChoice = { id: string; name: string };

export function JobUrlImport({
  resumes,
  onImported,
}: {
  resumes: readonly ResumeChoice[];
  /**
   * Handed the prefill so the parent can refill the form below, and the
   * resume the user chose so that saving can record the real match against
   * the same one the preview used.
   */
  onImported: (imported: ImportedJob, resumeVersionId?: string) => void;
}) {
  const [url, setUrl] = useState("");
  const [resumeId, setResumeId] = useState<string>(NO_RESUME);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportedJob | null>(null);
  const [isPending, startTransition] = useTransition();

  const fetchDetails = () => {
    setError(null);
    setResult(null);

    startTransition(async () => {
      const response = await importJobAction({
        url,
        resumeVersionId: resumeId === NO_RESUME ? undefined : resumeId,
      });

      if (!response.ok) {
        setError(
          response.message ?? response.fieldErrors?.url ?? "That link could not be read.",
        );
        return;
      }

      setResult(response.data);
      onImported(response.data, resumeId === NO_RESUME ? undefined : resumeId);
    });
  };

  const preview = result?.preview;
  const band = preview ? scoreBand(preview.score) : null;

  return (
    <section
      aria-labelledby="import-heading"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5"
    >
      <div className="flex flex-col gap-1">
        <h2 id="import-heading" className="flex items-center gap-2 text-sm font-medium">
          <Link2 className="size-4 text-muted-foreground" aria-hidden />
          Import from a job link
        </h2>
        <p className="text-sm text-muted-foreground">
          Paste the posting and the fields below fill themselves in. Pick a resume too and
          you will see the skill gap before you save.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field className="flex-1">
          <FieldLabel htmlFor="import-url">Job link</FieldLabel>
          <Input
            id="import-url"
            type="url"
            inputMode="url"
            placeholder="https://boards.greenhouse.io/acme/jobs/1234"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onKeyDown={(event) => {
              // Enter in this box must not submit the form below it.
              if (event.key === "Enter") {
                event.preventDefault();

                if (url.trim().length > 0 && !isPending) {
                  fetchDetails();
                }
              }
            }}
          />
        </Field>

        {resumes.length > 0 ? (
          <Field className="sm:w-56">
            <FieldLabel htmlFor="import-resume">Match against</FieldLabel>
            <Select value={resumeId} onValueChange={setResumeId}>
              <SelectTrigger id="import-resume">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_RESUME}>No resume</SelectItem>
                {resumes.map((resume) => (
                  <SelectItem key={resume.id} value={resume.id}>
                    {resume.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : null}

        <Button type="button" onClick={fetchDetails} disabled={isPending || url.trim().length === 0}>
          {isPending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Reading…
            </>
          ) : (
            "Fetch details"
          )}
        </Button>
      </div>

      <FieldDescription>
        Fetching replaces whatever is in the form below, so import first and edit after.
      </FieldDescription>

      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {result ? (
        <div className="flex flex-col gap-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="font-medium">
              {result.prefill.role || "Untitled role"}
              {result.prefill.company ? ` — ${result.prefill.company}` : ""}
            </span>
            {result.usedModel ? (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Sparkles className="size-3" aria-hidden />
                some fields read by the model
              </span>
            ) : null}
          </div>

          {result.notice ? (
            <p className="text-sm text-muted-foreground">{result.notice}</p>
          ) : null}

          {preview && band ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums">{preview.score}</span>
                <span className="text-sm text-muted-foreground">
                  out of 100 against {preview.resumeName} — {band.label.toLowerCase()},{" "}
                  {preview.matchedCount} of {preview.matchedCount + preview.missingCount} skills
                  matched
                </span>
              </div>

              <SkillChips
                findings={preview.findings}
                emptyMessage="The posting names no tool this matcher recognises."
              />

              <p className="text-xs text-muted-foreground">
                A preview only. Saving the application records the match properly.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
