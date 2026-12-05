"use client";

import { FileUp, Loader2, Plus } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { createPastedResumeAction, uploadResumeAction } from "@/lib/actions/resumes";
import {
  ACCEPT_ATTRIBUTE,
  MAX_RESUME_BYTES,
  MAX_RESUME_CHARS,
  MIN_RESUME_CHARS,
  formatBytes,
} from "@/lib/resumes/constants";

type Mode = "file" | "paste";
type Errors = Partial<Record<"name" | "file" | "text", string>>;

/**
 * Adding a resume: upload a file, or paste the text.
 *
 * Both routes exist because neither is sufficient alone. Most resumes are a
 * PDF or DOCX and should just be dropped in; a scanned one is an image, and
 * no amount of parsing will get words out of it — so pasting is offered as a
 * peer, not as an error recovery path buried behind a failure.
 *
 * The file is checked for size in the browser before it is sent, so a 40MB
 * file fails instantly instead of after a long upload. The server checks
 * again regardless.
 */
export function ResumeUpload({ hasResumes }: { hasResumes: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("file");
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [isPending, startTransition] = useTransition();

  const fileInput = useRef<HTMLInputElement>(null);

  const reset = () => {
    setName("");
    setText("");
    setFile(null);
    setErrors({});
    setMode("file");

    if (fileInput.current) {
      fileInput.current.value = "";
    }
  };

  const close = () => {
    setOpen(false);
    reset();
  };

  const onFileChange = (chosen: File | null) => {
    setFile(chosen);
    setErrors((current) => ({ ...current, file: undefined }));

    if (chosen && chosen.size > MAX_RESUME_BYTES) {
      setErrors((current) => ({
        ...current,
        file: `That file is ${formatBytes(chosen.size)}, over the ${formatBytes(MAX_RESUME_BYTES)} limit`,
      }));
      return;
    }

    // Saves the user naming it by hand, and is trivially editable.
    if (chosen && !name.trim()) {
      setName(chosen.name.replace(/\.(pdf|docx)$/i, "").slice(0, 80));
    }
  };

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrors({});

    startTransition(async () => {
      if (mode === "file") {
        if (!file) {
          setErrors({ file: "Choose a PDF or DOCX to upload" });
          return;
        }

        const formData = new FormData();
        formData.set("name", name);
        formData.set("file", file);

        const result = await uploadResumeAction(formData);

        if (result.ok) {
          toast.success(
            result.data.truncated
              ? `Saved “${result.data.name}” — it was long, so only the first ${MAX_RESUME_CHARS.toLocaleString()} characters were kept`
              : `Saved “${result.data.name}”`,
          );
          close();
          return;
        }

        setErrors(result.fieldErrors ?? {});

        if (result.message) {
          toast.error(result.message);
        }

        return;
      }

      const result = await createPastedResumeAction({ name, text });

      if (result.ok) {
        toast.success(`Saved “${result.data.name}”`);
        close();
        return;
      }

      setErrors(result.fieldErrors ?? {});

      if (result.message) {
        toast.error(result.message);
      }
    });
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="accent-gradient rounded-full hover:brightness-105"
      >
        <Plus className="size-4" aria-hidden />
        {hasResumes ? "Add resume" : "Add your first resume"}
      </Button>

      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add a resume</DialogTitle>
            <DialogDescription>
              Upload a PDF or DOCX and the text is read out of it on the server. Nothing is
              shared, and the file itself is not kept — only the words.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
            {/*
              Two peers, not a primary and a fallback: a scanned resume can
              only ever be pasted, and that is a normal situation.
            */}
            <div
              role="tablist"
              aria-label="How to add the resume"
              className="flex w-fit gap-1 rounded-full border border-border bg-raised p-1"
            >
              {(
                [
                  ["file", "Upload a file"],
                  ["paste", "Paste the text"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={mode === value}
                  onClick={() => {
                    setMode(value);
                    setErrors({});
                  }}
                  className={
                    mode === value
                      ? "rounded-full bg-surface px-3.5 py-1.5 text-sm font-medium shadow-[0_1px_2px_rgb(28_25_23/0.08)]"
                      : "rounded-full px-3.5 py-1.5 text-sm text-muted-foreground hover:text-foreground"
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            <FieldGroup>
              <Field data-invalid={Boolean(errors.name)}>
                <FieldLabel htmlFor="resume-name">Name</FieldLabel>
                <Input
                  id="resume-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Backend engineer — 2026"
                  aria-invalid={Boolean(errors.name)}
                />
                <FieldError errors={errors.name ? [{ message: errors.name }] : []} />
              </Field>

              {mode === "file" ? (
                <Field data-invalid={Boolean(errors.file)}>
                  <FieldLabel htmlFor="resume-file">File</FieldLabel>
                  <Input
                    id="resume-file"
                    ref={fileInput}
                    type="file"
                    accept={ACCEPT_ATTRIBUTE}
                    onChange={(event) => onFileChange(event.target.files?.[0] ?? null)}
                    aria-invalid={Boolean(errors.file)}
                    aria-describedby="resume-file-hint"
                  />
                  <p id="resume-file-hint" className="text-xs text-faint">
                    PDF or DOCX, up to {formatBytes(MAX_RESUME_BYTES)}.
                    {file ? ` Selected: ${file.name} (${formatBytes(file.size)}).` : ""}
                  </p>
                  <FieldError errors={errors.file ? [{ message: errors.file }] : []} />
                </Field>
              ) : (
                <Field data-invalid={Boolean(errors.text)}>
                  <FieldLabel htmlFor="resume-text">Resume text</FieldLabel>
                  <Textarea
                    id="resume-text"
                    rows={10}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    placeholder="Paste the whole resume — experience, skills, education."
                    aria-invalid={Boolean(errors.text)}
                    aria-describedby="resume-text-hint"
                  />
                  <p id="resume-text-hint" className="text-xs text-faint">
                    {text.trim().length.toLocaleString()} characters. At least{" "}
                    {MIN_RESUME_CHARS}, at most {MAX_RESUME_CHARS.toLocaleString()}.
                  </p>
                  <FieldError errors={errors.text ? [{ message: errors.text }] : []} />
                </Field>
              )}
            </FieldGroup>

            <DialogFooter>
              <Button type="button" variant="ghost" onClick={close} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Reading the file…
                  </>
                ) : (
                  <>
                    <FileUp className="size-4" aria-hidden />
                    Save resume
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
