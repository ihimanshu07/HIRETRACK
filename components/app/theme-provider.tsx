"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/**
 * Light, dark, or whatever the operating system says.
 *
 * `attribute="class"` because the dark palette in globals.css is defined
 * under `.dark`, and `@custom-variant dark (&:is(.dark *))` keys every
 * `dark:` utility off that class.
 *
 * `disableTransitionOnChange` suppresses CSS transitions for the instant the
 * class flips. Without it every element with a `transition` on a colour
 * animates at once and the whole page smears through an intermediate state
 * on its way to the other theme.
 */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
