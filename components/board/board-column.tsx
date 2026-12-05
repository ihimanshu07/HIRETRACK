"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";

import { BoardCard, type BoardCardData } from "@/components/board/board-card";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { STAGE_MARK, STATUS_LABELS } from "@/lib/applications/constants";
import { cn } from "@/lib/utils";

export function BoardColumn({
  status,
  cards,
  onMove,
}: {
  status: ApplicationStatus;
  cards: BoardCardData[];
  onMove: (id: string, status: ApplicationStatus) => void;
}) {
  // The column itself is a drop target, so an empty column can still receive
  // a card — with only the cards as targets there would be nothing to hit.
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${status}`,
    data: { type: "column", status },
  });

  return (
    <section
      aria-labelledby={`column-${status}-heading`}
      className="flex w-[17.5rem] shrink-0 flex-col gap-3"
    >
      {/*
        The column's identity is the mark, not coloured text: six headings in
        six different colours would fight each other across the board.
      */}
      <h2
        id={`column-${status}-heading`}
        className="flex items-center gap-2 border-b pb-2 text-sm font-medium"
      >
        <span className={cn("size-1.5 shrink-0 rounded-full", STAGE_MARK[status])} aria-hidden />
        {STATUS_LABELS[status]}
        <span className="ml-auto text-xs font-normal text-muted-foreground">{cards.length}</span>
      </h2>

      <SortableContext
        items={cards.map((card) => card.id)}
        strategy={verticalListSortingStrategy}
      >
        <ul
          ref={setNodeRef}
          className={cn(
            "flex min-h-28 flex-col gap-2 rounded-md border border-dashed p-1.5 transition-colors",
            isOver ? "border-ring bg-accent" : "border-transparent",
          )}
        >
          {cards.map((card) => (
            <BoardCard key={card.id} card={card} onMove={onMove} />
          ))}

          {cards.length === 0 ? (
            <li className="px-2 py-6 text-center text-xs text-muted-foreground">
              Nothing here
            </li>
          ) : null}
        </ul>
      </SortableContext>
    </section>
  );
}
