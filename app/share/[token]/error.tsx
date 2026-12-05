"use client";

import Link from "next/link";

/**
 * A failure on the public board.
 *
 * Its own boundary because the audience is different: a visitor here has no
 * account, cannot sign in to work around it, and should not be told
 * anything about the inside of the system. One sentence, and the one action
 * available to them — ask the person who sent the link.
 */
export default function SharedBoardError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6 py-16">
      <h1 className="display text-3xl">This board could not be loaded</h1>

      <p className="prose-reading text-muted-foreground">
        Something went wrong at our end, not with the link. Try again in a
        moment; if it keeps happening, ask whoever shared it to send a new
        one.
      </p>

      <div>
        <button
          type="button"
          onClick={reset}
          className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-raised"
        >
          Try again
        </button>
      </div>

      <p className="text-sm text-muted-foreground">
        <Link href="/" className="underline underline-offset-4">
          HireTrack
        </Link>{" "}
        keeps one honest record of a job search.
      </p>
    </main>
  );
}
