"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * One press, light or dark.
 *
 * The three-way choice — Light, Dark, Follow the system — stays in the
 * account menu, because "follow the system" is a real preference and not the
 * same as light. But the thing people reach for is the switch, not the
 * preference, so it gets a button of its own in the header.
 *
 * It works off `resolvedTheme`, so someone on "follow the system" at night
 * sees the sun and gets light when they press it: the button always offers
 * the opposite of what is on screen. Pressing it commits to an explicit
 * choice, which is what someone overriding their system wants.
 *
 * The label names the destination ("Switch to dark") rather than the state,
 * because a control is read as the action it performs.
 */

/*
 * "Has this hydrated yet", without setting state in an effect.
 *
 * The stored preference is unknown on the server, so an icon chosen from it
 * would differ between the server render and the first client render — a
 * hydration mismatch React resolves by throwing the server's HTML away.
 * `useSyncExternalStore` is given a server snapshot of `false` and a client
 * snapshot of `true`, which is exactly the signal wanted; the store never
 * changes, so `subscribe` has nothing to do.
 */
const neverChanges = () => () => {};
const onTheClient = () => true;
const onTheServer = () => false;

export function ThemeButton({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(neverChanges, onTheClient, onTheServer);

  const isDark = resolvedTheme === "dark";
  const next = isDark ? "light" : "dark";

  /*
   * A same-sized placeholder before hydration, so the header does not
   * reflow and the user menu beside it does not jump.
   */
  if (!hydrated) {
    return <div className={cn("size-8 shrink-0", className)} aria-hidden />;
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={cn("rounded-full", className)}
    >
      {isDark ? (
        <Sun className="size-4" aria-hidden />
      ) : (
        <Moon className="size-4" aria-hidden />
      )}
    </Button>
  );
}
