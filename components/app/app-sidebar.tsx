"use client";

import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useState } from "react";

import { AppNav } from "@/components/app/app-nav";
import { BrandMark } from "@/components/app/brand-mark";
import { Wordmark } from "@/components/app/wordmark";
import { SIDEBAR_COOKIE } from "@/components/app/sidebar-cookie";
import { cn } from "@/lib/utils";

/** A year: the choice is a preference, not a session detail. */
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * The sidebar, and the control that collapses it.
 *
 * Collapsed is a rail of icons rather than nothing at all. A sidebar that
 * disappears entirely has to grow a floating button somewhere to come back,
 * which is one more piece of furniture than hiding it was worth; a 4rem rail
 * keeps every destination one click away and the toggle where it was.
 *
 * The choice is written to a cookie so the server renders the right width on
 * the next request. Reading it from localStorage in an effect would mean
 * shipping the wrong width first and correcting it after paint, which is a
 * visible jump on every navigation.
 */
export function AppSidebar({ defaultCollapsed }: { defaultCollapsed: boolean }) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "1" : "0"};path=/;max-age=${COOKIE_MAX_AGE};samesite=lax`;
  }

  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    /*
      A margin, not a panel: tinted a shade off the page and separated by a
      single rule, so the eye goes to the record and not to the furniture.
    */
    <aside
      className={cn(
        "hidden shrink-0 flex-col gap-7 border-r bg-sidebar py-5 transition-[width] duration-200 ease-out md:flex",
        collapsed ? "w-16 px-2" : "w-56 px-4",
      )}
    >
      <div
        className={cn(
          "flex gap-2",
          collapsed ? "flex-col items-center" : "items-center justify-between pl-3",
        )}
      >
        {collapsed ? (
          <Link
            href="/dashboard"
            aria-label="HireTrack"
            className="flex size-9 items-center justify-center rounded-lg text-base focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <BrandMark />
          </Link>
        ) : (
          <Wordmark />
        )}

        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-raised hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ToggleIcon className="size-4" aria-hidden />
        </button>
      </div>

      <AppNav collapsed={collapsed} />
    </aside>
  );
}
