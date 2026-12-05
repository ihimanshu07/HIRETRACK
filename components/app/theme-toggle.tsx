"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

import {
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu";

/**
 * Choosing the theme.
 *
 * Three options rather than a two-state switch, because "follow the system"
 * is a real preference and not the same as light: someone whose laptop
 * turns dark at sunset wants the app to as well, and a toggle that only
 * says on/off cannot express that.
 *
 * Nothing is rendered until hydration has finished. The server has no idea
 * what the stored preference is, so markup showing the current choice would
 * differ between the server and the first client render — a hydration
 * mismatch that React resolves by logging an error and throwing the
 * server's HTML away. A fixed-height placeholder holds the space so the
 * menu does not jump when the real control appears.
 */

const OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

/*
 * "Has this hydrated yet", without setting state in an effect.
 *
 * `useSyncExternalStore` is given a server snapshot of `false` and a client
 * snapshot of `true`: React uses the first while hydrating and the second
 * immediately afterwards, which is exactly the signal wanted. The store
 * never changes, so `subscribe` has nothing to do.
 */
const neverChanges = () => () => {};
const onTheClient = () => true;
const onTheServer = () => false;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const hydrated = useSyncExternalStore(neverChanges, onTheClient, onTheServer);

  return (
    <>
      <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
        Appearance
      </DropdownMenuLabel>

      {hydrated ? (
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          {OPTIONS.map((option) => (
            <DropdownMenuRadioItem
              key={option.value}
              value={option.value}
              className="cursor-pointer"
            >
              <option.icon className="size-4" aria-hidden />
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      ) : (
        <div className="h-[6.5rem]" aria-hidden />
      )}
    </>
  );
}
