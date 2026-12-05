"use client";

import { Check, Copy, Link2, Loader2, Plus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createShareLinkAction, revokeShareLinkAction } from "@/lib/actions/share";
import type { ShareLinkRecord } from "@/lib/data/share";
import { formatDate, formatDateTime } from "@/lib/format";
import { MAX_SHARE_LABEL_CHARS } from "@/lib/validations/share";

/**
 * Making and closing read-only links to your board.
 *
 * The one screen in the app where a mistake is public, so it is written to
 * be read before it is used: what a viewer can see is stated in full above
 * the button, not hidden behind a help icon, and every live link shows
 * whether anyone has actually opened it.
 */

const EXPIRY_OPTIONS = [
  { value: "7", label: "7 days" },
  { value: "30", label: "30 days" },
  { value: "90", label: "90 days" },
  { value: "0", label: "Until I close it" },
] as const;

function shareUrl(token: string): string {
  if (typeof window === "undefined") {
    return `/share/${token}`;
  }

  return `${window.location.origin}/share/${token}`;
}

/** Live, expired or closed — the three states a link can be in. */
function linkState(link: ShareLinkRecord): "live" | "expired" | "closed" {
  if (link.revokedAt) {
    return "closed";
  }

  if (link.expiresAt && link.expiresAt.getTime() <= Date.now()) {
    return "expired";
  }

  return "live";
}

function CopyButton({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(token));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // A denied clipboard permission is not an error worth a red toast —
      // the URL is on screen and can be selected.
      toast.message("Copy the address from the box instead.");
    }
  };

  return (
    <Button variant="outline" size="sm" onClick={copy}>
      {copied ? (
        <>
          <Check className="size-4" aria-hidden />
          Copied
        </>
      ) : (
        <>
          <Copy className="size-4" aria-hidden />
          Copy
        </>
      )}
      <span className="sr-only">the address of this link</span>
    </Button>
  );
}

export function ShareLinks({ links }: { links: ShareLinkRecord[] }) {
  const [label, setLabel] = useState("");
  const [expiry, setExpiry] = useState<string>("30");
  const [isPending, startTransition] = useTransition();
  const [revoking, setRevoking] = useState<string | null>(null);

  const create = () => {
    startTransition(async () => {
      const result = await createShareLinkAction({
        label: label.trim() || undefined,
        expiresInDays: Number(expiry),
      });

      if (result.ok) {
        setLabel("");
        toast.success("Link created. Copy it from the list below.");

        return;
      }

      toast.error(result.message ?? "The link could not be created.");
    });
  };

  const revoke = (link: ShareLinkRecord) => {
    setRevoking(link.id);

    startTransition(async () => {
      const result = await revokeShareLinkAction(link.id);

      setRevoking(null);

      if (result.ok) {
        toast.success("Closed. That address no longer opens anything.");

        return;
      }

      toast.error(result.message ?? "The link could not be closed.");
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <p className="prose-reading max-w-prose text-sm text-muted-foreground">
          A share link opens a read-only page showing{" "}
          <strong className="font-medium text-foreground">
            the company, the role, the stage and the date you applied
          </strong>
          , and nothing else. Your salary figures, your notes, your contacts,
          your reminders and your resumes are never on it. Anyone with the
          address can open it, so send it to people rather than posting it.
        </p>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <Label htmlFor="share-label" className="text-xs text-muted-foreground">
              What is it for? (optional)
            </Label>
            <Input
              id="share-label"
              value={label}
              maxLength={MAX_SHARE_LABEL_CHARS}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="For my mentor"
              disabled={isPending}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="share-expiry" className="text-xs text-muted-foreground">
              Expires
            </Label>
            <Select value={expiry} onValueChange={setExpiry} disabled={isPending}>
              <SelectTrigger id="share-expiry" className="w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EXPIRY_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button onClick={create} disabled={isPending}>
            {isPending && revoking === null ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Creating…
              </>
            ) : (
              <>
                <Plus className="size-4" aria-hidden />
                Create link
              </>
            )}
          </Button>
        </div>
      </div>

      {links.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No links yet. Nothing of yours is public.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {links.map((link) => {
            const state = linkState(link);
            const url = `/share/${link.token}`;

            return (
              <li
                key={link.id}
                className="flex flex-col gap-2 rounded-lg border border-border bg-raised px-4 py-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <p className="text-sm font-medium">
                    {link.label || "Untitled link"}{" "}
                    {state === "live" ? null : (
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        {state === "closed" ? "closed" : "expired"}
                      </span>
                    )}
                  </p>

                  {state === "live" ? (
                    <div className="flex items-center gap-2">
                      <CopyButton token={link.token} />
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => revoke(link)}
                        disabled={isPending}
                      >
                        {revoking === link.id ? "Closing…" : "Close"}
                      </Button>
                    </div>
                  ) : null}
                </div>

                {state === "live" ? (
                  <p className="flex items-center gap-2 font-mono text-xs break-all text-muted-foreground">
                    <Link2 className="size-3.5 shrink-0" aria-hidden />
                    {url}
                  </p>
                ) : null}

                {/*
                  The view count is the point of keeping a closed link
                  around: "did anyone ever open the one I sent in March"
                  is a question that only gets asked afterwards.
                */}
                <p className="text-xs text-muted-foreground">
                  Created {formatDate(link.createdAt)}
                  {link.expiresAt
                    ? `, ${state === "expired" ? "expired" : "expires"} ${formatDate(link.expiresAt)}`
                    : ", no expiry"}
                  {link.revokedAt ? `, closed ${formatDate(link.revokedAt)}` : ""}
                  {" · "}
                  {link.viewCount === 0
                    ? "never opened"
                    : `opened ${link.viewCount} ${link.viewCount === 1 ? "time" : "times"}, last ${formatDateTime(link.lastViewedAt)}`}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
