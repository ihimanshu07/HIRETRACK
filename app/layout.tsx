import type { Metadata } from "next";
import { Inter, Instrument_Serif } from "next/font/google";

import { ThemeProvider } from "@/components/app/theme-provider";

import "./globals.css";

/*
 * Two faces, split by what the reader is doing.
 *
 * Inter runs the app: a neo-grotesque with real tabular figures, which is what
 * a screen full of counts and dates needs. Instrument Serif is display only —
 * one weight, high contrast, set large for page titles and the figures that
 * matter. It is never used for body text, where its thin strokes would cost
 * legibility. The split is functional: sans to operate, serif to announce.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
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
      className={`${inter.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
