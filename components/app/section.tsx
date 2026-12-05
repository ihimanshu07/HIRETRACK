import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * A panel.
 *
 * One container for every region of the app, so the page reads as a set of
 * related surfaces rather than a stack of unrelated blocks. The heading sits
 * on a rule inside the panel, which separates the label from the content
 * without needing a second border around it.
 */
export function Section({
  id,
  title,
  description,
  action,
  children,
  className,
}: {
  /** Used to label the section for assistive technology. */
  id: string;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-border bg-surface p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-2.5">
        <h2 id={`${id}-heading`} className="text-sm font-medium">
          {title}
        </h2>
        {action ? <div className="flex items-center gap-2">{action}</div> : null}
      </div>

      {description ? (
        <p className="max-w-prose text-sm text-muted-foreground">{description}</p>
      ) : null}

      {children}
    </section>
  );
}

/**
 * What a region says when it has nothing in it.
 *
 * An empty screen is an invitation, so this always names the next action
 * rather than just reporting the absence.
 */
export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-strong bg-raised px-4 py-6">
      <p className="max-w-prose text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}
