import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { AppNav } from "@/components/app/app-nav";
import { AppSidebar } from "@/components/app/app-sidebar";
import { SIDEBAR_COOKIE } from "@/components/app/sidebar-cookie";
import { ThemeButton } from "@/components/app/theme-button";
import { UserMenu } from "@/components/app/user-menu";
import { Wordmark } from "@/components/app/wordmark";
import { Toaster } from "@/components/ui/sonner";
import { requireUser } from "@/lib/auth/session";

/**
 * Every route in this group depends on the session, so there is no static
 * shell worth prerendering: this segment is allowed to block. Rendering an app
 * shell to someone who is about to be bounced to /login is worse than waiting.
 */
export const instant = false;

/**
 * The real gate for everything under this route group.
 *
 * The proxy already redirected unauthenticated visitors, but that check reads
 * only a cookie and is explicitly optimistic, so the session is verified again
 * here on the server before any protected UI is rendered.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, cookieStore] = await Promise.all([requireUser(), cookies()]);

  return (
    <div className="flex min-h-svh flex-col md:flex-row">
      <AppSidebar defaultCollapsed={cookieStore.get(SIDEBAR_COOKIE)?.value === "1"} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b px-4 py-3 md:px-10">
          <Wordmark className="md:hidden" />

          <div className="ml-auto flex items-center gap-1">
            <ThemeButton />
            <UserMenu
              name={user.name ?? null}
              email={user.email ?? null}
              image={user.image ?? null}
            />
          </div>
        </header>

        <div className="border-b px-2 py-2 md:hidden">
          <AppNav orientation="horizontal" />
        </div>

        {/* 72rem keeps tables and prose from stretching on a wide monitor. */}
        <main className="min-w-0 flex-1 px-4 py-9 md:px-10">
          <div className="mx-auto w-full max-w-[72rem]">{children}</div>
        </main>
      </div>

      <Toaster />
    </div>
  );
}
