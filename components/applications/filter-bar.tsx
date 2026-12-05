"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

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
import {
  APPLICATION_SOURCES,
  APPLICATION_STATUSES,
  SOURCE_LABELS,
  STATUS_LABELS,
} from "@/lib/applications/constants";
import { MAX_QUERY_CHARS } from "@/lib/validations/filters";

/**
 * Narrowing the list.
 *
 * Writes to the URL rather than to local state, so the view is linkable, the
 * back button steps through it, and a reload lands on the same list. Every
 * read on the page derives from the same query string, which means there is
 * exactly one copy of "what is being shown".
 *
 * The text box is debounced and the selects are not: typing produces a
 * keystroke every hundred milliseconds and choosing a stage happens once.
 * Treating them the same would either lag the selects or hammer the server
 * on every letter.
 */

const DEBOUNCE_MS = 300;
/** A select needs a non-empty value, and "" is how a param is cleared. */
const ANY = "__any";

export function FilterBar({ total }: { total: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [isPending, startTransition] = useTransition();
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  const status = searchParams.get("status") ?? ANY;
  const source = searchParams.get("source") ?? ANY;
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  const active = ["q", "status", "source", "from", "to"].some((key) =>
    Boolean(searchParams.get(key)),
  );

  const push = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams.toString());

    if (value === "" || value === ANY) {
      next.delete(key);
    } else {
      next.set(key, value);
    }

    const search = next.toString();

    startTransition(() => {
      // `scroll: false`: the list is below the bar, and jumping to the top on
      // every keystroke moves what the person is reading.
      router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
    });
  };

  /*
   * The text box drives the URL after a pause. The effect is skipped while
   * the box already agrees with the URL, so a back-navigation that changes
   * `q` does not immediately push it again.
   */
  useEffect(() => {
    const current = searchParams.get("q") ?? "";

    if (query === current) {
      return;
    }

    const timer = setTimeout(() => push("q", query.trim()), DEBOUNCE_MS);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  /* A URL change from elsewhere — Clear, or the back button — wins. */
  useEffect(() => {
    const current = searchParams.get("q") ?? "";

    if (document.activeElement !== inputRef.current) {
      setQuery(current);
    }
  }, [searchParams]);

  const clear = () => {
    setQuery("");

    startTransition(() => {
      router.replace(pathname, { scroll: false });
    });

    inputRef.current?.focus();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <Label htmlFor="filter-q" className="text-xs text-muted-foreground">
            Search
          </Label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint"
              aria-hidden
            />
            <Input
              id="filter-q"
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value.slice(0, MAX_QUERY_CHARS))}
              placeholder="Company, role, location or a word in your notes"
              className="pl-9"
              type="search"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-status" className="text-xs text-muted-foreground">
            Stage
          </Label>
          <Select value={status} onValueChange={(value) => push("status", value)}>
            <SelectTrigger id="filter-status" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any stage</SelectItem>
              {APPLICATION_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {STATUS_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-source" className="text-xs text-muted-foreground">
            Source
          </Label>
          <Select value={source} onValueChange={(value) => push("source", value)}>
            <SelectTrigger id="filter-source" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any source</SelectItem>
              {APPLICATION_SOURCES.map((value) => (
                <SelectItem key={value} value={value}>
                  {SOURCE_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-from" className="text-xs text-muted-foreground">
            Applied from
          </Label>
          <Input
            id="filter-from"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => push("from", event.target.value)}
            className="w-40"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="filter-to" className="text-xs text-muted-foreground">
            to
          </Label>
          <Input
            id="filter-to"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => push("to", event.target.value)}
            className="w-40"
          />
        </div>

      </div>

      {/*
        The count is announced, not just shown: filtering changes the page
        under someone who cannot see that it got shorter. Clear sits on this
        line rather than at the end of the controls above, where a wrap
        leaves it orphaned on a row of its own.
      */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {isPending
            ? "Filtering…"
            : active
              ? `${total} ${total === 1 ? "application matches" : "applications match"} these filters`
              : `${total} ${total === 1 ? "application" : "applications"}`}
        </p>

        {active ? (
          <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={clear}>
            <X className="size-3.5" aria-hidden />
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  );
}
