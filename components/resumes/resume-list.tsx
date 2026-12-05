"use client";

import { FileText, Pencil, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Empty } from "@/components/app/section";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { deleteResumeAction, renameResumeAction } from "@/lib/actions/resumes";
import { formatDate } from "@/lib/format";

export type ResumeRow = {
  id: string;
  name: string;
  source: "PDF" | "DOCX" | "PASTED";
  fileName: string | null;
  charCount: number;
  createdAt: Date;
  matchCount: number;
};

const SOURCE_LABELS: Record<ResumeRow["source"], string> = {
  PDF: "PDF",
  DOCX: "DOCX",
  PASTED: "Pasted",
};

export function ResumeList({ resumes }: { resumes: ResumeRow[] }) {
  const [renaming, setRenaming] = useState<ResumeRow | null>(null);
  const [confirming, setConfirming] = useState<ResumeRow | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [isPending, startTransition] = useTransition();

  const openRename = (resume: ResumeRow) => {
    setName(resume.name);
    setError(undefined);
    setRenaming(resume);
  };

  const submitRename = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const target = renaming;

    if (!target) {
      return;
    }

    startTransition(async () => {
      const result = await renameResumeAction({ id: target.id, name });

      if (result.ok) {
        toast.success("Resume renamed");
        setRenaming(null);
        return;
      }

      setError(result.fieldErrors?.name);

      if (result.message) {
        toast.error(result.message);
      }
    });
  };

  const remove = () => {
    const target = confirming;

    if (!target) {
      return;
    }

    startTransition(async () => {
      const result = await deleteResumeAction(target.id);

      if (result.ok) {
        toast.success(`Deleted “${target.name}”`);
        setConfirming(null);
      } else {
        toast.error(result.message ?? "Could not delete that resume.");
      }
    });
  };

  if (resumes.length === 0) {
    return (
      <Empty>
        No resumes saved yet. Add one and you will be able to check it against any job
        description from the application it belongs to.
      </Empty>
    );
  }

  return (
    <>
      <ul className="flex flex-col divide-y divide-border">
        {resumes.map((resume) => (
          <li key={resume.id} className="flex flex-wrap items-center gap-4 py-3.5">
            <FileText className="size-4 shrink-0 text-faint" aria-hidden />

            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="truncate text-sm font-medium">{resume.name}</p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-faint">
                <span>{SOURCE_LABELS[resume.source]}</span>
                <span>{resume.charCount.toLocaleString()} characters</span>
                <span>Added {formatDate(resume.createdAt)}</span>
                {resume.matchCount > 0 ? (
                  <span>
                    {resume.matchCount} {resume.matchCount === 1 ? "match" : "matches"}
                  </span>
                ) : null}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => openRename(resume)}
                aria-label={`Rename ${resume.name}`}
              >
                <Pencil className="size-4" aria-hidden />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setConfirming(resume)}
                aria-label={`Delete ${resume.name}`}
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Dialog open={renaming !== null} onOpenChange={(next) => !next && setRenaming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename resume</DialogTitle>
            <DialogDescription>Only the label changes; the text is untouched.</DialogDescription>
          </DialogHeader>

          <form onSubmit={submitRename} noValidate className="flex flex-col gap-6">
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="rename-resume">Name</FieldLabel>
              <Input
                id="rename-resume"
                value={name}
                onChange={(event) => setName(event.target.value)}
                aria-invalid={Boolean(error)}
              />
              <FieldError errors={error ? [{ message: error }] : []} />
            </Field>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setRenaming(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Saving…" : "Save name"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={confirming !== null} onOpenChange={(next) => !next && setConfirming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{confirming?.name}”?</DialogTitle>
            <DialogDescription>
              {/*
                Said plainly, because it is the one thing someone would worry
                about: scores already calculated are kept, and keep this name.
              */}
              The resume text is removed for good. Match scores you have already run stay on
              their applications — they keep this resume&rsquo;s name.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setConfirming(null)}>
              Keep it
            </Button>
            <Button type="button" variant="destructive" onClick={remove} disabled={isPending}>
              {isPending ? "Deleting…" : "Delete resume"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
