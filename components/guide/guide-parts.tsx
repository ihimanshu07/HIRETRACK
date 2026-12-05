import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** The sections, in order. Drives both the page and its contents list. */
export const GUIDE_SECTIONS = [
  { id: "what-it-is", title: "What HireTrack is" },
  { id: "first-five-minutes", title: "Your first five minutes" },
  { id: "an-application", title: "What an application holds" },
  { id: "import", title: "Importing a job from its link" },
  { id: "stages", title: "The six stages" },
  { id: "board", title: "Using the board" },
  { id: "history", title: "History" },
  { id: "people", title: "People" },
  { id: "resumes", title: "Your resumes" },
  { id: "resume-match", title: "Checking a resume against a job" },
  { id: "analytics", title: "What the numbers mean" },
  { id: "reminders", title: "Reminders" },
  { id: "daily-email", title: "The daily email" },
  { id: "time-zone", title: "Your time zone" },
  { id: "your-data", title: "Your data" },
  { id: "appearance", title: "Light and dark" },
  { id: "keyboard", title: "Keyboard and screen readers" },
  { id: "finding", title: "Finding things" },
  { id: "export", title: "Taking your data out" },
  { id: "sharing", title: "Sharing your board" },
  { id: "problems", title: "If something looks wrong" },
] as const;

export function GuideSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-4 scroll-mt-24">
      <h2 id={`${id}-heading`} className="font-sans text-xl font-semibold">
        {/*
          The anchor is on the heading itself rather than a hover-revealed
          link icon: a documentation page is for linking to, and a visible
          target is easier to hit than one that appears on hover.
        */}
        <a id={id} href={`#${id}`} className="underline-offset-4 hover:underline">
          {title}
        </a>
      </h2>

      {/* ~68 characters: past that the eye loses the line it was on. */}
      <div className="prose-reading flex max-w-[36rem] flex-col gap-4 text-foreground">
        {children}
      </div>
    </section>
  );
}

/**
 * A numbered sequence.
 *
 * Numbered only where the content really is ordered — setting the account up
 * happens in this order and no other. Everywhere else in this guide the lists
 * are unnumbered, because they are sets of things rather than steps.
 */
export function Steps({ items }: { items: { title: string; body: ReactNode }[] }) {
  return (
    <ol className="flex flex-col gap-5">
      {items.map((step, index) => (
        <li key={step.title} className="flex gap-4">
          <span
            aria-hidden
            className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border font-sans text-xs text-muted-foreground"
          >
            {index + 1}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="font-sans text-sm font-medium">{step.title}</p>
            <div className="text-[1rem] leading-[1.65]">{step.body}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A plain list of facts. */
export function Facts({ items }: { items: { term: string; description: ReactNode }[] }) {
  return (
    <dl className="flex flex-col">
      {items.map((item) => (
        <div key={item.term} className="flex flex-col gap-1 border-t py-3 sm:flex-row sm:gap-6">
          <dt className="font-sans text-sm font-medium sm:w-44 sm:shrink-0">{item.term}</dt>
          <dd className="text-[1rem] leading-[1.6] text-muted-foreground">{item.description}</dd>
        </div>
      ))}
    </dl>
  );
}

/** An aside worth stopping at — used sparingly, three times in the whole guide. */
export function Note({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "border-l-2 border-primary py-1 pl-4 font-sans text-sm text-muted-foreground",
        className,
      )}
    >
      {children}
    </p>
  );
}

/** A key or a button name, set apart from the prose around it. */
export function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-[0.8125rem] text-foreground">
      {children}
    </kbd>
  );
}
