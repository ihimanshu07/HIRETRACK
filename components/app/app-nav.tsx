"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_ITEMS } from "@/components/app/nav-items";
import { cn } from "@/lib/utils";

/**
 * The main navigation.
 *
 * The active item is a filled pill in the accent wash, matching the rounded
 * idiom the rest of the product uses; everything else is quiet until hovered.
 */
export function AppNav({ orientation = "vertical" }: { orientation?: "vertical" | "horizontal" }) {
  const pathname = usePathname();
  const vertical = orientation === "vertical";

  return (
    <nav
      aria-label="Main"
      className={cn("flex", vertical ? "flex-col gap-px" : "flex-row gap-1 overflow-x-auto")}
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);

        const content = (
          <>
            <Icon className="size-4 shrink-0" aria-hidden />
            <span>{label}</span>
          </>
        );

        const shared =
          "flex items-center gap-2.5 rounded-lg text-sm whitespace-nowrap transition-colors";
        const box = vertical ? "px-3 py-2" : "px-3 py-1.5";

        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              shared,
              box,
              "focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
              isActive
                ? "bg-accent font-medium text-accent-foreground"
                : "text-muted-foreground hover:bg-raised hover:text-foreground",
            )}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
