"use client";

import { MoreVertical } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { APPLICATION_STATUSES, STATUS_LABELS } from "@/lib/applications/constants";

/**
 * Moving a card without dragging.
 *
 * Drag and drop is never the only way to do something here: this works on a
 * touch screen, with a keyboard, and with a screen reader, and it is the same
 * server action the drag uses.
 */
export function MoveCardMenu({
  card,
  onMove,
}: {
  card: { id: string; company: string; status: ApplicationStatus };
  onMove: (id: string, status: ApplicationStatus) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-7 shrink-0 text-muted-foreground"
          aria-label={`Move ${card.company} to another stage`}
        >
          <MoreVertical className="size-4" aria-hidden />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Move to</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {APPLICATION_STATUSES.filter((status) => status !== card.status).map((status) => (
          <DropdownMenuItem key={status} onSelect={() => onMove(card.id, status)}>
            {STATUS_LABELS[status]}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
