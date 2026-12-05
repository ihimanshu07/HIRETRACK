"use client";

import { BellRing, CalendarCheck, KanbanSquare, LineChart, ListChecks, Target } from "lucide-react";

import { MorphingWords, type MorphWord } from "@/components/marketing/morphing-words";

/**
 * The hero sentence, with its three cycling chips.
 *
 * The word lists live here rather than on the page because each one carries a
 * Lucide icon — a function component — and functions cannot be handed from a
 * Server Component to a Client Component as props. Keeping the data inside the
 * client boundary is both the fix and the honest place for it: these words are
 * part of the animation, not content the page configures.
 *
 * Each list is real features rather than synonyms for "stuff", so the sentence
 * still says something true at every frame.
 */

const THINGS_TRACKED: MorphWord[] = [
  { label: "applications", Icon: ListChecks, tone: "text-stage-interview" },
  { label: "take-homes", Icon: Target, tone: "text-stage-assessment" },
  { label: "interviews", Icon: CalendarCheck, tone: "text-stage-applied" },
];

const THINGS_REMEMBERED: MorphWord[] = [
  { label: "follow-ups", Icon: BellRing, tone: "text-stage-offer" },
  { label: "recruiters", Icon: KanbanSquare, tone: "text-chart-3" },
  { label: "deadlines", Icon: CalendarCheck, tone: "text-chart-4" },
];

const THINGS_LEARNED: MorphWord[] = [
  { label: "reply rates", Icon: LineChart, tone: "text-chart-5" },
  { label: "what works", Icon: Target, tone: "text-stage-interview" },
];

export function HeroSentence() {
  return (
    <p className="max-w-[38rem] text-lg leading-relaxed text-muted-foreground sm:text-xl">
      One honest record of your
      <MorphingWords words={THINGS_TRACKED} />, your
      <MorphingWords words={THINGS_REMEMBERED} />, and
      <MorphingWords words={THINGS_LEARNED} />.
    </p>
  );
}
