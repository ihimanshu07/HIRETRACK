"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * A word in the hero sentence that cycles through its synonyms.
 *
 * Every word is laid into the same grid cell, so the chip is always as wide as
 * its longest word and the sentence never reflows as the words change — a line of text that jumps every two seconds is worse than no
 * animation at all. Each swap fades and lifts rather than sliding, which is
 * quieter at this size.
 *
 * Three accessibility rules, all load-bearing:
 *   - the full list is rendered for screen readers and read once, statically,
 *     because an aria-live region that fires every two seconds is unusable;
 *   - the visible cycling text is aria-hidden, so it is never announced twice;
 *   - prefers-reduced-motion stops the cycle on the first word entirely.
 */

export type MorphWord = {
  label: string;
  Icon: LucideIcon;
  /** Tailwind text colour for the icon, so each word keeps its own note. */
  tone: string;
};

const INTERVAL_MS = 2200;

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToMotionPreference(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);

  query.addEventListener("change", onChange);

  return () => query.removeEventListener("change", onChange);
}

/**
 * Subscribing to a media query is reading an external store, so that is the
 * hook for it: no effect, no setState during render, and the server snapshot
 * is explicit rather than an assumption that happens to hydrate cleanly.
 */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToMotionPreference,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    // On the server, assume motion is wanted. If it is not, the first client
    // snapshot corrects it before the interval has had a chance to fire.
    () => false,
  );
}

export function MorphingWords({ words, className }: { words: MorphWord[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const reducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    if (reducedMotion || words.length < 2) {
      return;
    }

    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % words.length);
    }, INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [reducedMotion, words.length]);

  if (words.length === 0) {
    return null;
  }

  return (
    <>
      {/* Read once, in full, instead of announcing every swap. */}
      <span className="sr-only">{words.map((word) => word.label).join(", ")}</span>

      <span
        aria-hidden
        className={cn(
          "relative mx-0.5 inline-grid h-9 shrink-0 place-items-center rounded-full border border-border bg-surface px-3 align-middle",
          className,
        )}
        style={{ boxShadow: "0 1px 2px rgb(28 25 23 / 0.06)" }}
      >
        {/*
          Every word is laid into the same grid cell. The invisible ones hold
          the chip open at its widest, so the sentence around it never moves.
        */}
        {words.map((word, wordIndex) => {
          const isCurrent = wordIndex === index;

          return (
            <span
              key={word.label}
              className={cn(
                "col-start-1 row-start-1 flex items-center gap-1.5 whitespace-nowrap transition-all duration-500",
                isCurrent
                  ? "translate-y-0 opacity-100 blur-0"
                  : "invisible -translate-y-1 opacity-0 blur-[2px]",
              )}
            >
              <word.Icon className={cn("size-4 shrink-0", word.tone)} aria-hidden />
              <span className="font-medium">{word.label}</span>
            </span>
          );
        })}
      </span>
    </>
  );
}
