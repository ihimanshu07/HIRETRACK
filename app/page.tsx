import Link from "next/link";

import { ThemeButton } from "@/components/app/theme-button";
import { Wordmark } from "@/components/app/wordmark";
import { HeroSentence } from "@/components/marketing/hero-sentence";
import { Backdrop } from "@/components/marketing/backdrop";
import { Button } from "@/components/ui/button";
import { APPLICATION_STATUSES, STAGE_MARK, STATUS_LABELS } from "@/lib/applications/constants";

/**
 * The landing page is a hero and nothing else.
 *
 * Someone arriving here needs one sentence and a way in; the guide is a click
 * away for anyone who wants the detail, and the product itself is the real
 * argument. The six stages appear as a single row of marks because seeing the
 * sequence explains the board faster than a paragraph about it would.
 */
export default function HomePage() {
  return (
    <>
      <header className="relative z-20 mx-auto flex h-16 w-full max-w-[72rem] items-center justify-between gap-4 px-6">
        <Wordmark href="/" />

        <nav
          aria-label="Primary"
          className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-3 md:flex"
        >
          <Link href="/guide" className="pill pill-glow text-foreground/85 hover:text-foreground">
            How it works
          </Link>
          <Link href="/login" className="pill pill-glow text-foreground/85 hover:text-foreground">
            Sign in
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeButton />
          <Button asChild size="sm" className="accent-gradient rounded-full hover:brightness-105">
            <Link href="/signup">Start tracking</Link>
          </Button>
        </div>
      </header>

      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-6 py-16">
        <Backdrop />

        <div className="relative z-10 flex w-full max-w-[46rem] flex-col items-center gap-8 text-center">
          <h1 className="display text-[clamp(2.75rem,8.5vw,5rem)]">
            Where did that
            <br />
            application go?
          </h1>

          <HeroSentence />

          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              asChild
              size="lg"
              className="accent-gradient rounded-full px-7 hover:brightness-105"
            >
              <Link href="/signup">Start tracking</Link>
            </Button>
            <Link
              href="/login"
              className="pill pill-glow px-5 py-2.5 text-foreground/85 hover:text-foreground"
            >
              Sign in
            </Link>
          </div>

          <ul className="flex flex-wrap items-center justify-center gap-2 pt-4">
            {APPLICATION_STATUSES.map((status) => (
              <li
                key={status}
                className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-xs text-muted-foreground"
              >
                <span
                  className={`size-1.5 shrink-0 rounded-full ${STAGE_MARK[status]}`}
                  aria-hidden
                />
                {STATUS_LABELS[status]}
              </li>
            ))}
          </ul>
        </div>
      </main>

      <footer className="relative z-10 border-t border-border">
        {/*
          One link. The name is in the header and the guide is already there
          as "How it works"; repeating both down here is furniture, not
          navigation.
        */}
        <div className="mx-auto flex w-full max-w-[72rem] items-center justify-end px-6 py-5 text-sm text-faint">
          <Link href="/signup" className="underline-offset-4 hover:text-foreground hover:underline">
            Create account
          </Link>
        </div>
      </footer>
    </>
  );
}
