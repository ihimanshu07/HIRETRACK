"use client";

import { LogOut } from "lucide-react";

import { ThemeToggle } from "@/components/app/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOutAction } from "@/lib/actions/auth";

export type UserMenuProps = {
  name: string | null;
  email: string | null;
  image: string | null;
};

function initials(name: string | null, email: string | null): string {
  const source = name?.trim() || email?.trim() || "";

  if (!source) {
    return "?";
  }

  const parts = source.split(/[\s@._-]+/).filter(Boolean);

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * The account menu: a single avatar, and everything else behind it.
 *
 * The name is not on the trigger. A header should say where you are, not who
 * you are — you already know, and on a single-tenant tracker nobody else is
 * ever signed in. It is kept one press away, at the head of the menu, where
 * it answers the only question it is ever asked: *which* account is this.
 * Taking it off the header also leaves the top bar with exactly two controls,
 * both circular and both the same size.
 *
 * The avatar is bare — no button box around it. A ghost button's hover fill
 * behind a circle reads as a smudge; the ring thickening is the whole of the
 * hover state, and it is enough.
 */
export function UserMenu({ name, email, image }: UserMenuProps) {
  const label = name ?? email ?? "your account";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Account menu for ${label}`}
        className="group rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <Avatar
          className={[
            "size-8 transition-shadow",
            /*
              The border lives on the Avatar's own ::after, so a ring here
              would be a second circle. Shadow draws the outline instead, and
              it animates where a border cannot.
            */
            "after:border-0",
            "shadow-[0_0_0_1px_var(--border)]",
            "group-hover:shadow-[0_0_0_1px_var(--strong)]",
            "group-data-[state=open]:shadow-[0_0_0_2px_var(--ring)]",
          ].join(" ")}
        >
          {image ? <AvatarImage src={image} alt="" /> : null}
          <AvatarFallback className="bg-raised text-[0.6875rem] font-medium tracking-wide text-muted-foreground group-hover:text-foreground">
            {initials(name, email)}
          </AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-60">
        {/*
          Not a DropdownMenuLabel: that primitive is sized for a one-line
          caption above a group, and this is an identity card. Plain markup,
          padded to line up with the items below it.
        */}
        <div className="flex items-center gap-2.5 px-2 py-2">
          <Avatar className="size-8">
            {image ? <AvatarImage src={image} alt="" /> : null}
            <AvatarFallback className="bg-raised text-[0.6875rem] font-medium tracking-wide text-muted-foreground">
              {initials(name, email)}
            </AvatarFallback>
          </Avatar>

          <div className="flex min-w-0 flex-col">
            {name ? <span className="truncate text-sm leading-tight">{name}</span> : null}
            {email ? (
              <span className="truncate text-xs leading-tight text-muted-foreground">{email}</span>
            ) : null}
          </div>
        </div>

        <DropdownMenuSeparator />

        <ThemeToggle />

        <DropdownMenuSeparator />

        {/*
          Sign-out is a POST through a server action rather than a link: a GET
          that mutates session state can be triggered by a prefetch or an
          <img> tag on another site.
        */}
        <form action={signOutAction}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full cursor-pointer">
              <LogOut className="size-4" aria-hidden />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
