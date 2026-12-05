"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { updateDigestSettingsAction } from "@/lib/actions/settings";

/**
 * Digest preferences.
 *
 * The time-zone list is passed in from the server rather than read from `Intl`
 * in the browser, so the ~400 identifiers never enter the client bundle, and
 * both sides agree on which zones are valid.
 */
export function DigestSettingsForm({
  timeZones,
  initialTimezone,
  initialDigestOptIn,
}: {
  timeZones: string[];
  initialTimezone: string;
  initialDigestOptIn: boolean;
}) {
  const [timezone, setTimezone] = useState(initialTimezone);
  /**
   * A zone the server's list did not offer but the browser reports.
   *
   * Runtimes disagree on canonical names — an older ICU build lists
   * `Asia/Calcutta` where a current browser reports `Asia/Kolkata`, and both
   * are the same zone. Membership of the list is therefore not a validity
   * test; it is only what the dropdown happens to offer. Anything `Intl`
   * accepts is added to the options so it can be selected and saved.
   */
  const [extraZone, setExtraZone] = useState<string | null>(
    timeZones.includes(initialTimezone) ? null : initialTimezone,
  );
  const [digestOptIn, setDigestOptIn] = useState(initialDigestOptIn);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  /**
   * The browser's own zone, read on click.
   *
   * Not read during render: the server has no way to know it, so rendering it
   * would be a hydration mismatch, and reading it in an effect would mean a
   * state write on every mount. A click is the only moment the answer is
   * actually wanted.
   */
  const useBrowserZone = () => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;

    if (!detected) {
      toast.error("This browser did not report a time zone.");
      return;
    }

    if (detected === timezone) {
      toast.info(`Already set to ${detected}.`);
      return;
    }

    if (!timeZones.includes(detected)) {
      setExtraZone(detected);
    }

    setTimezone(detected);
    toast.success(`Switched to ${detected}. Save to keep it.`);
  };

  const options = extraZone && !timeZones.includes(extraZone)
    ? [extraZone, ...timeZones]
    : timeZones;

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result = await updateDigestSettingsAction({ timezone, digestOptIn });

      if (result.ok) {
        toast.success("Settings saved");
        return;
      }

      setError(result.fieldErrors?.timezone ?? result.message ?? "Could not save your settings.");
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={Boolean(error)}>
          <FieldLabel htmlFor="timezone">Time zone</FieldLabel>
          {/*
            A native select: 400-odd options in a custom listbox is slower to
            use with a keyboard than the one the operating system provides,
            which supports type-ahead out of the box.
          */}
          <select
            id="timezone"
            name="timezone"
            value={timezone}
            aria-invalid={Boolean(error)}
            onChange={(event) => setTimezone(event.target.value)}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none aria-invalid:border-destructive"
          >
            {options.map((zone) => (
              <option key={zone} value={zone}>
                {zone}
              </option>
            ))}
          </select>
          <FieldDescription>
            Decides what &ldquo;due today&rdquo; means, both on the reminders
            page and in the daily email.{" "}
            <button
              type="button"
              onClick={useBrowserZone}
              className="underline underline-offset-4"
            >
              Use this browser&apos;s zone
            </button>
            .
          </FieldDescription>
          <FieldError errors={error ? [{ message: error }] : []} />
        </Field>

        <Field orientation="horizontal">
          <Checkbox
            id="digest-opt-in"
            checked={digestOptIn}
            onCheckedChange={(next) => setDigestOptIn(next === true)}
          />
          <div className="flex flex-col gap-1">
            <FieldLabel htmlFor="digest-opt-in">Email me a daily digest</FieldLabel>
            <FieldDescription>
              One email a day listing everything overdue or due today. Nothing
              is sent on a day with nothing to report.
            </FieldDescription>
          </div>
        </Field>
      </FieldGroup>

      <div>
        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving…" : "Save settings"}
        </Button>
      </div>
    </form>
  );
}
