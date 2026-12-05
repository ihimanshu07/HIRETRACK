import Link from "next/link";

import { ThemeButton } from "@/components/app/theme-button";
import { Wordmark } from "@/components/app/wordmark";
import { Backdrop } from "@/components/marketing/backdrop";
import { Button } from "@/components/ui/button";

/**
 * The landing page is a hero and nothing else.
 *
 * Someone arriving here needs one sentence and a way in. The guide is a click
 * away for anyone who wants the detail, and the product itself is the real
 * argument, so there is nothing below the fold to scroll to.
 *
 * The type does the work. One headline set as large and as tight as it will
 * go, one line of explanation set small enough that it never competes, one
 * button, and nothing between them but space. The only colour is the wash
 * behind the words.
 */
export default function HomePage() {
  return (
    /* The wash sits behind the header too, so the colour starts at the very
       top of the window rather than under a white strip. No overflow-hidden:
       Backdrop clips its own bleed, and clipping here would cut off anything
       taller than the window with no scrollbar to reach it. */
    <div className="relative flex flex-1 flex-col">
      <Backdrop />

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
            className="rounded-full px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Sign in
          </Link>

          <ThemeButton />

          <Button asChild className="h-9 rounded-full px-5">
            <Link href="/signup">Start tracking</Link>
          </Button>
        </nav>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 pt-14 pb-28 sm:pt-20">
        <div className="flex flex-col items-center gap-6 text-center">
          <h1 className="display max-w-[15ch] text-[clamp(2.5rem,7.5vw,4.5rem)]">
            Every application, on one board.
          </h1>

          <p className="max-w-[34rem] text-[0.9375rem] leading-relaxed text-muted-foreground">
            Track what you applied for and when, get a nudge before a follow-up
            goes cold, and see which parts of your search are actually working.
          </p>

          <Button asChild className="mt-2 h-11 rounded-full px-7 text-[0.9375rem]">
            <Link href="/signup">Start tracking</Link>
          </Button>
        </div>
      </main>
    </div>
  );
}
