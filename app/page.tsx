import Link from "next/link";

import { ThemeButton } from "@/components/app/theme-button";
import { Wordmark } from "@/components/app/wordmark";
import { BoardPreview } from "@/components/marketing/board-preview";
import { HeroSentence } from "@/components/marketing/hero-sentence";
import { Backdrop } from "@/components/marketing/backdrop";
import { Button } from "@/components/ui/button";

/**
 * The landing page is a hero and nothing else.
 *
 * Someone arriving here needs one sentence and a way in; the guide is a click
 * away for anyone who wants the detail, and the product itself is the real
 * argument — so the page ends on the board rather than on a second ask.
 *
 * The headline runs in two beats, the question in grey and the answer in ink.
 * The tone changes at the line, not on a word inside it: the first line is the
 * reason someone is here and the second is what the product does about it.
 *
 * One colour event (the sign-up button) and one moving thing (the sentence).
 * Everything else holds still.
 */
export default function HomePage() {
  return (
    <>
      <header className="relative z-20 mx-auto flex h-20 w-full max-w-[72rem] items-center justify-between gap-4 px-6">
        <Wordmark href="/" />

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/guide"
            className="hidden rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            How it works
          </Link>
          <Link
            href="/login"
            className="hidden rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            Sign in
          </Link>

          <ThemeButton />

          {/* Quiet here so the hero's button is the page's only filled colour. */}
          <Button asChild variant="outline" className="h-9 rounded-full px-5 font-normal">
            <Link href="/signup">Start tracking</Link>
          </Button>
        </nav>
      </header>

      <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-6 pt-10 pb-20 sm:pt-16">
        <Backdrop className="opacity-50" />

        <div className="relative z-10 flex w-full max-w-[64rem] flex-col items-center gap-10">
          <div className="flex max-w-[46rem] flex-col items-center gap-7 text-center">
            <h1 className="display text-[clamp(2.5rem,7.5vw,4.5rem)]">
              <span className="block text-muted-foreground">Where did that application go?</span>
              <span className="block">Every one, on one board.</span>
            </h1>

            <HeroSentence />

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Button asChild className="h-11 rounded-full px-7 text-[0.9375rem]">
                <Link href="/signup">Start tracking</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-11 rounded-full px-7 text-[0.9375rem] font-normal text-muted-foreground"
              >
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>

          <BoardPreview />
        </div>
      </main>
    </>
  );
}
