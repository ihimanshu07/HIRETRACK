import { Check, Minus } from "lucide-react";

import type { SkillFinding } from "@/lib/matching/types";

/**
 * Matched and missing skills, as chips.
 *
 * Three signals on every chip, because one is never enough: the tint, an
 * icon, and the group heading above it. A chip that reads "Terraform" with
 * a dash beside it is legible in greyscale, to a screen reader, and to
 * someone who cannot tell the two tints apart.
 *
 * Required-but-missing skills carry a word, not a red dot. "Required" is
 * the fact; red is a mood, and a job search produces enough of those.
 */

function Chip({ finding }: { finding: SkillFinding }) {
  const required = finding.emphasis === "required";

  return (
    <li
      className={
        finding.matched
          ? "inline-flex items-center gap-1.5 rounded-full bg-accent px-2.5 py-1 text-xs text-accent-foreground"
          : "inline-flex items-center gap-1.5 rounded-full border border-strong bg-raised px-2.5 py-1 text-xs text-muted-foreground"
      }
    >
      {finding.matched ? (
        <Check className="size-3 shrink-0" aria-hidden />
      ) : (
        <Minus className="size-3 shrink-0" aria-hidden />
      )}
      <span className="text-foreground">{finding.label}</span>
      {required && !finding.matched ? (
        <span className="text-[0.625rem] tracking-wide text-faint uppercase">required</span>
      ) : null}
    </li>
  );
}

export function SkillChips({
  findings,
  emptyMessage,
}: {
  findings: SkillFinding[];
  emptyMessage: string;
}) {
  if (findings.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  return (
    <ul className="flex flex-wrap gap-1.5">
      {findings.map((finding) => (
        <Chip key={finding.id} finding={finding} />
      ))}
    </ul>
  );
}
