"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createApplicationAction, updateApplicationAction } from "@/lib/actions/applications";
import {
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  SOURCE_LABELS,
  STATUS_LABELS,
} from "@/lib/applications/constants";
import {
  applicationSchema,
  type ApplicationFormInput,
  type ApplicationFormValues,
} from "@/lib/validations/application";

export type ApplicationFormProps = {
  /** Present when editing. */
  applicationId?: string;
  defaultValues: ApplicationFormInput;
  /** Where Cancel goes back to. */
  cancelHref: string;
  /**
   * Run after a successful create, before navigating away. Used by the
   * import flow to record the match it previewed. Failures are the hook's
   * own business: the application is already saved by the time it runs.
   */
  onCreated?: (id: string) => Promise<void> | void;
};

export function ApplicationForm({
  applicationId,
  defaultValues,
  cancelHref,
  onCreated,
}: ApplicationFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const isEditing = Boolean(applicationId);

  /**
   * The third generic is the schema's *output* type, because that is what the
   * resolver produces. The parsed output is not what gets submitted though:
   * the server action re-validates with the same schema and needs the raw
   * strings, so `getValues()` is read inside the handler instead.
   */
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors },
  } = useForm<ApplicationFormInput, unknown, ApplicationFormValues>({
    resolver: zodResolver(applicationSchema),
    defaultValues,
  });

  const onSubmit = () => {
    const values = getValues();

    setFormError(null);

    startTransition(async () => {
      const result = applicationId
        ? await updateApplicationAction(applicationId, values)
        : await createApplicationAction(values);

      if (result.ok) {
        toast.success(isEditing ? "Application updated" : "Application added");

        if (!applicationId && onCreated) {
          await onCreated(result.data.id);
        }

        router.push(`/applications/${result.data.id}`);
        return;
      }

      // The same schema runs on the server, so a field error here means the
      // browser check was bypassed — surface it next to the field anyway.
      if (result.fieldErrors) {
        for (const [field, message] of Object.entries(result.fieldErrors)) {
          if (message) {
            setError(field as keyof ApplicationFormInput, { message });
          }
        }
      }

      setFormError(result.message ?? "Please check the highlighted fields.");
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-8">
      {formError ? (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.company)}>
            <FieldLabel htmlFor="company">Company</FieldLabel>
            <Input
              id="company"
              autoFocus
              placeholder="Stripe"
              aria-invalid={Boolean(errors.company)}
              {...register("company")}
            />
            <FieldError errors={[errors.company]} />
          </Field>

          <Field data-invalid={Boolean(errors.role)}>
            <FieldLabel htmlFor="role">Role</FieldLabel>
            <Input
              id="role"
              placeholder="Software Engineer"
              aria-invalid={Boolean(errors.role)}
              {...register("role")}
            />
            <FieldError errors={[errors.role]} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.status)}>
            <FieldLabel htmlFor="status">Status</FieldLabel>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="status" aria-invalid={Boolean(errors.status)}>
                    <SelectValue placeholder="Choose a status" />
                  </SelectTrigger>
                  <SelectContent>
                    {APPLICATION_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {STATUS_LABELS[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError errors={[errors.status]} />
          </Field>

          <Field data-invalid={Boolean(errors.source)}>
            <FieldLabel htmlFor="source">Source</FieldLabel>
            <Controller
              control={control}
              name="source"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="source" aria-invalid={Boolean(errors.source)}>
                    <SelectValue placeholder="Where did you find it?" />
                  </SelectTrigger>
                  <SelectContent>
                    {APPLICATION_SOURCES.map((source) => (
                      <SelectItem key={source} value={source}>
                        {SOURCE_LABELS[source]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError errors={[errors.source]} />
          </Field>
        </div>

        <Field data-invalid={Boolean(errors.jobUrl)}>
          <FieldLabel htmlFor="jobUrl">Job posting URL</FieldLabel>
          <Input
            id="jobUrl"
            inputMode="url"
            placeholder="stripe.com/jobs/listing/..."
            aria-invalid={Boolean(errors.jobUrl)}
            aria-describedby="jobUrl-hint"
            {...register("jobUrl")}
          />
          <FieldDescription id="jobUrl-hint">
            https:// is added for you if you leave it off.
          </FieldDescription>
          <FieldError errors={[errors.jobUrl]} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(errors.location)}>
            <FieldLabel htmlFor="location">Location</FieldLabel>
            <Input
              id="location"
              placeholder="Remote (US)"
              aria-invalid={Boolean(errors.location)}
              {...register("location")}
            />
            <FieldError errors={[errors.location]} />
          </Field>

          <Field data-invalid={Boolean(errors.appliedAt)}>
            <FieldLabel htmlFor="appliedAt">Applied on</FieldLabel>
            <Input
              id="appliedAt"
              type="date"
              aria-invalid={Boolean(errors.appliedAt)}
              aria-describedby="appliedAt-hint"
              {...register("appliedAt")}
            />
            <FieldDescription id="appliedAt-hint">
              Set automatically when a card leaves Wishlist.
            </FieldDescription>
            <FieldError errors={[errors.appliedAt]} />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field data-invalid={Boolean(errors.salaryMin)}>
            <FieldLabel htmlFor="salaryMin">Salary from</FieldLabel>
            <Input
              id="salaryMin"
              inputMode="numeric"
              placeholder="120000"
              aria-invalid={Boolean(errors.salaryMin)}
              {...register("salaryMin")}
            />
            <FieldError errors={[errors.salaryMin]} />
          </Field>

          <Field data-invalid={Boolean(errors.salaryMax)}>
            <FieldLabel htmlFor="salaryMax">Salary to</FieldLabel>
            <Input
              id="salaryMax"
              inputMode="numeric"
              placeholder="150000"
              aria-invalid={Boolean(errors.salaryMax)}
              {...register("salaryMax")}
            />
            <FieldError errors={[errors.salaryMax]} />
          </Field>

          <Field data-invalid={Boolean(errors.salaryCurrency)}>
            <FieldLabel htmlFor="salaryCurrency">Currency</FieldLabel>
            <Input
              id="salaryCurrency"
              maxLength={3}
              placeholder="USD"
              className="uppercase"
              aria-invalid={Boolean(errors.salaryCurrency)}
              {...register("salaryCurrency")}
            />
            <FieldError errors={[errors.salaryCurrency]} />
          </Field>
        </div>

        <Field data-invalid={Boolean(errors.resumeVersion)}>
          <FieldLabel htmlFor="resumeVersion">Resume version</FieldLabel>
          <Input
            id="resumeVersion"
            placeholder="backend-v2"
            aria-invalid={Boolean(errors.resumeVersion)}
            aria-describedby="resumeVersion-hint"
            {...register("resumeVersion")}
          />
          <FieldDescription id="resumeVersion-hint">
            Which CV you sent, so the analytics can compare them.
          </FieldDescription>
          <FieldError errors={[errors.resumeVersion]} />
        </Field>

        <Field data-invalid={Boolean(errors.jobDescription)}>
          <FieldLabel htmlFor="jobDescription">Job description</FieldLabel>
          <Textarea
            id="jobDescription"
            rows={8}
            placeholder="Paste the responsibilities and requirements, or import them from the job link."
            aria-describedby="jobDescription-hint"
            aria-invalid={Boolean(errors.jobDescription)}
            {...register("jobDescription")}
          />
          <FieldDescription id="jobDescription-hint">
            Kept so you can score a resume against this posting without pasting it again.
          </FieldDescription>
          <FieldError errors={[errors.jobDescription]} />
        </Field>

        <Field data-invalid={Boolean(errors.notes)}>
          <FieldLabel htmlFor="notes">Notes</FieldLabel>
          <Textarea
            id="notes"
            rows={5}
            placeholder="Who you spoke to, what to prepare, how it went…"
            aria-invalid={Boolean(errors.notes)}
            {...register("notes")}
          />
          <FieldError errors={[errors.notes]} />
        </Field>
      </FieldGroup>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : isEditing ? "Save changes" : "Add application"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.push(cancelHref)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
