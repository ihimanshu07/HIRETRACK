"use client";

/**
 * The last resort: the root layout itself failed.
 *
 * This replaces the entire document, so it must render its own `<html>` and
 * `<body>` — and it cannot rely on anything the app normally provides. No
 * fonts (the layout that loads them is what broke), no theme class, no
 * Tailwind utilities that depend on the design tokens being defined. Hence
 * the inline styles: an error page that depends on the thing that failed is
 * not an error page.
 *
 * In practice almost nothing reaches here, which is exactly why it is worth
 * having. The alternative is a blank white screen.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "2rem",
          background: "#faf8f5",
          color: "#1c1917",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif",
          lineHeight: 1.6,
        }}
      >
        <main style={{ maxWidth: "32rem" }}>
          <h1 style={{ fontSize: "1.5rem", margin: "0 0 0.75rem", fontWeight: 600 }}>
            HireTrack could not start this page
          </h1>

          <p style={{ margin: "0 0 1.25rem", color: "#57534e" }}>
            Something failed before the application finished loading. Nothing
            was being saved, so your data is as you left it.
          </p>

          <button
            type="button"
            onClick={reset}
            style={{
              border: "1px solid #1c1917",
              background: "#1c1917",
              color: "#faf8f5",
              borderRadius: "0.5rem",
              padding: "0.5rem 1rem",
              fontSize: "0.9375rem",
              cursor: "pointer",
            }}
          >
            Reload
          </button>

          {error.digest ? (
            <p style={{ marginTop: "1.5rem", fontSize: "0.8125rem", color: "#78716c" }}>
              Reference <code>{error.digest}</code>
            </p>
          ) : null}
        </main>
      </body>
    </html>
  );
}
