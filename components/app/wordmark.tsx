import Link from "next/link";

import { BrandMark } from "@/components/app/brand-mark";
import { cn } from "@/lib/utils";

/**
 * The wordmark: the mark, then the name set solid in one colour.
 *
 * One colour, not two. A name split across an accent is a logo doing a trick;
 * the mark beside it already carries the colour, and once it does, colouring
 * half the word as well is the second accessory Chanel tells you to take off.
 *
 * Not tracked-out capitals either — letter-spaced uppercase is the default
 * chrome of every dashboard template, and it makes a six-letter name harder
 * to read, not more considered.
 */
export function Wordmark({
  href = "/dashboard",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2 text-base leading-none font-semibold",
        "rounded-sm focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
        className,
      )}
    >
      <BrandMark />
      <span>HireTrack</span>
    </Link>
  );
}
