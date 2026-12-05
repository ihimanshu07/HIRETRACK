import { cn } from "@/lib/utils";

/**
 * The page backdrop: a ruled dot grid that fades to nothing.
 *
 * Two layers and no animation. The grid is the faintest possible nod to ruled
 * paper — the thing a job search used to be kept on — and it is masked to an
 * ellipse so it never reaches the edges of the viewport or sits behind the
 * footer. Over it, one soft wash of the accent gives the headline something to
 * sit on without becoming a gradient hero.
 *
 * Nothing here moves. The only motion on the page is the sentence that
 * changes its own words, which is enough for one screen.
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
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(circle, var(--strong) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          // Fades out well before the edges, so the grid reads as texture
          // rather than as a pattern someone forgot to crop.
          maskImage: "radial-gradient(ellipse 65% 55% at 50% 38%, #000 0%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse 65% 55% at 50% 38%, #000 0%, transparent 72%)",
          opacity: 0.5,
        }}
      />

      <div
        className="absolute top-[-14rem] left-1/2 h-[42rem] w-[64rem] -translate-x-1/2"
        style={{
          background:
            "radial-gradient(ellipse at center, color-mix(in oklab, var(--primary) 8%, transparent), transparent 68%)",
        }}
      />
    </div>
  );
}
