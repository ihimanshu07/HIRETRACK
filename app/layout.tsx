import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";

import { ThemeProvider } from "@/components/app/theme-provider";

import "./globals.css";

/*
 * One face, doing every job.
 *
 * Plus Jakarta Sans is geometric enough to carry a headline at extrabold and
 * even enough to set a dense table at 400, with the tabular figures a screen
 * full of counts and dates needs. Pairing it with a second family would mean
 * announcing a change of voice the product never actually makes: weight and
 * size separate a page title from a table cell perfectly well on their own.
 */
const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HireTrack — keep one honest record of your job search",
    template: "%s · HireTrack",
  },
  description:
    "Track every application on one board, never miss a follow-up, and see which parts of your search are actually working.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    /*
      `suppressHydrationWarning` on <html> is required by next-themes and is
      not a workaround for a mistake: the theme script writes `class` and
      `style` on this element before React hydrates, deliberately, so that
      the page never flashes white on the way to dark. React would otherwise
      report the attribute it did not write. The suppression is one element
      deep and does not reach the body.
    */
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
