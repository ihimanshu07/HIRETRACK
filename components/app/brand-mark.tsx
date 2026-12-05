import { cn } from "@/lib/utils";

/**
 * The HireTrack mark.
 *
 * Four cells on a grid with the last one filled: a board, and one thing that
 * has got where it was going. Drawn as outlines at a single stroke weight so
 * it sits beside the wordmark as type does — the same visual weight as the
 * letters, rather than a coloured tile shouting next to them.
 *
 * The one filled cell is the only colour in the lockup, and it is bottom
 * right because that is where a sequence ends. Everything else inherits
 * `currentColor`, so the mark follows the text into dark mode without a
 * second set of values.
 *
 * The same geometry is drawn in `app/icon.svg` for the browser tab, where it
 * is inverted onto a filled tile — a 16px outline disappears in a tab strip.
 * If one changes, change both: they are duplicated on purpose, because
 * Next.js reads the favicon off disk as a file and cannot share a component.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      focusable="false"
      className={cn("size-[1.15em] shrink-0", className)}
    >
      <g stroke="currentColor" strokeWidth="1.9">
        <rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2.1" />
        <rect x="13" y="3.5" width="7.5" height="7.5" rx="2.1" />
        <rect x="3.5" y="13" width="7.5" height="7.5" rx="2.1" />
      </g>
      <rect x="13" y="13" width="7.5" height="7.5" rx="2.1" className="fill-primary" />
    </svg>
  );
}
