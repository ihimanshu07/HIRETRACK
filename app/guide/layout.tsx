import { io } from "next/cache";
import Link from "next/link";
import type { ReactNode } from "react";
import { Suspense } from "react";

import { ThemeButton } from "@/components/app/theme-button";
import { Wordmark } from "@/components/app/wordmark";
import { GUIDE_SECTIONS } from "@/components/guide/guide-parts";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/session";

/**
 * The guide sits outside the signed-in shell on purpose: somebody has to be
 * able to read how the product works before deciding to create an account.
 * The header adapts instead — back to the app if there is a session, sign-up
 * if there is not.
 */
async function HeaderActions() {
  /*
   * Reading the session decrypts a cookie, which reaches for the crypto RNG —
   * an unstable value that Next refuses to bake into a prerender. `io()`
   * marks this as the dynamic boundary, so the guide's shell still prerenders
   * and only these two buttons stream in per request.
   */
  await io();

  const user = await getSessionUser();

  return user ? (
    <Button asChild variant="outline" size="sm">
      <Link href="/dashboard">Back to the app</Link>
    </Button>
  ) : (
    <>
      <Button asChild variant="ghost" size="sm">
        <Link href="/login">Sign in</Link>
      </Button>
      <Button asChild size="sm">
        <Link href="/signup">Create account</Link>
      </Button>
    </>
  );
}

export default function GuideLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[64rem] items-center justify-between gap-4 px-6 py-4">
          <Wordmark href="/" />
          <div className="flex items-center gap-1">
            {/* The guide is the longest read in the product, so the switch is here too. */}
            <ThemeButton />
            <Suspense fallback={null}>
              <HeaderActions />
            </Suspense>
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[64rem] flex-1 px-6 py-12">
        <div className="flex flex-col gap-12 lg:flex-row lg:gap-16">
          {/*
            Plain anchors, no JavaScript: a contents list that needs a script
            to work is worse than one that does not.
          */}
          <nav
            aria-label="On this page"
            className="lg:sticky lg:top-24 lg:h-fit lg:w-52 lg:shrink-0"
          >
            <p className="mb-3 text-sm font-medium">On this page</p>
            <ol className="flex flex-col gap-1.5">
              {GUIDE_SECTIONS.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>

      {/*
        One link, right-aligned. The name is already at the top of every page
        and the footer is not a second place to say it; a footer that only
        repeats what the header said is furniture.
      */}
      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-[64rem] items-center justify-end px-6 py-6 text-sm text-muted-foreground">
          <Link href="/" className="underline-offset-4 hover:text-foreground hover:underline">
            Home
          </Link>
        </div>
      </footer>
    </div>
  );
}
