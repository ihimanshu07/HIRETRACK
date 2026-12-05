import Link from "next/link";

/**
 * A URL that is not a page.
 *
 * Deliberately outside the app layout: whoever is reading this may not be
 * signed in — a mistyped share link lands here — so it cannot assume a
 * session or show navigation into private pages.
 */
export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-4 px-6 py-16">
      <p className="font-mono text-xs text-faint">404</p>

      <h1 className="display text-3xl">There is nothing at this address</h1>

      <p className="prose-reading text-muted-foreground">
        The link may be mistyped, or it may point at something that has since
        been deleted. Share links in particular are long and break easily when
        they are copied across two lines.
      </p>

      <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href="/" className="underline underline-offset-4">
          HireTrack
        </Link>
        <Link href="/dashboard" className="underline underline-offset-4">
          Your dashboard
        </Link>
        <Link href="/guide" className="underline underline-offset-4">
          The guide
        </Link>
      </p>
    </main>
  );
}
