import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * The heading block every page opens with.
 *
 * One component so the title size, the sentence beneath it and the position of
 * the primary action are identical on all nine pages — a person should never
 * have to re-find the "new application" button because a page laid itself out
 * differently.
 */
export function PageHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="flex max-w-prose flex-col gap-1.5">
        <h1 className="display text-[2.125rem]">{title}</h1>
        {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
      </div>

      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </header>
  );
}
