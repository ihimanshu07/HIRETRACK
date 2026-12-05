import { cn } from "@/lib/utils";

/**
 * The page backdrop: one gradient, edge to edge, with a dot grid over it.
 *
 * Cool on the left and warm on the right, overlapping through the middle.
 * It is the only place in the product where colour runs at full strength,
 * which is what lets every surface in front of it stay plain white — the
 * page reads as warm without a single tinted card.
 *
 * The wash is pulled well past its container on all four sides so the blur
 * never resolves into a cut edge; the parent clips it. The dots sit on top
 * at the container's real bounds, because a texture that bleeds would show
 * its own edge where the wash does not.
 *
 * Light mode only. Over black the same stops go muddy — a dim smear where
 * the light theme gets light — so dark mode draws nothing and keeps its flat
 * black ground.
 *
 * Decorative throughout: aria-hidden and pointer-events-none, carrying no
 * meaning that is not also written in words.
 */
export function Backdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}
    >
      <div className="hero-wash absolute -inset-32 dark:hidden" />
      <div className="hero-dots absolute inset-0 dark:hidden" />
    </div>
  );
}
