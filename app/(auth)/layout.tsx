import Link from "next/link";
import type { ReactNode } from "react";

import { ThemeButton } from "@/components/app/theme-button";
import { Wordmark } from "@/components/app/wordmark";
import { Backdrop } from "@/components/marketing/backdrop";

/**
 * The sign-in shell.
 *
 * Same backdrop as the landing page, so arriving here does not feel like
 * leaving the product — but the form sits on a white card above it, which
 * keeps the fields on a plain surface where they belong.
 *
 * Nothing clips here. Backdrop clips its own bleed, and clipping again at
 * this level silently cut the bottom off the card on a short window — with
 * min-h-svh there is no scrollbar to reach what was cut.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-svh flex-col">
      <Backdrop />

      <header className="relative z-10 flex h-16 items-center justify-between px-6">
        <Wordmark href="/" />

        <div className="flex items-center gap-2">
          <Link
            href="/guide"
            className="pill pill-glow hidden text-foreground/85 hover:text-foreground sm:inline-flex"
          >
            How it works
          </Link>
          <ThemeButton />
        </div>
      </header>

      {/*
        Slightly above centre: an optically centred form sits a little high,
        and it leaves the footer link room without pushing the fields down.
      */}
      <main className="relative z-10 flex flex-1 items-start justify-center px-6 pt-6 pb-20 sm:pt-[8vh]">
        <div className="w-full max-w-[23rem] rounded-2xl border border-border bg-surface p-7 shadow-[0_1px_2px_rgb(20_20_20/0.05),0_16px_40px_-12px_rgb(20_20_20/0.1)] dark:shadow-none">
          {children}
        </div>
      </main>
    </div>
  );
}
