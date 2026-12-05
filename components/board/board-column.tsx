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
    /*
      A tray, a shade down from the page, so the white cards in it read as
      objects lying on something rather than as six floating lists. The tray
      is the only container on the board that is not a card.
    */
    <section
      aria-labelledby={`column-${status}-heading`}
      className="flex w-[18rem] shrink-0 flex-col gap-3 rounded-2xl bg-muted/70 p-3"
    >
      {/*
        The column's identity is the mark, not coloured text: six headings in
        six different colours would fight each other across the board.
      */}
      <h2
        id={`column-${status}-heading`}
        className="flex items-center gap-2 px-1 text-sm font-medium"
      >
        <span className={cn("size-1.5 shrink-0 rounded-full", STAGE_MARK[status])} aria-hidden />
        {STATUS_LABELS[status]}
        <span className="ml-auto rounded-full bg-surface px-2 py-0.5 text-xs font-normal text-muted-foreground tabular-nums">
          {cards.length}
        </span>
      </h2>

      <SortableContext items={cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
        <ul
          ref={setNodeRef}
          className={cn(
            "flex min-h-28 flex-1 flex-col gap-2 rounded-xl p-1 transition-colors duration-200",
            isOver ? "bg-accent ring-2 ring-ring/40 ring-inset" : "bg-transparent",
          )}
        >
          {cards.map((card, index) => (
            <BoardCard key={card.id} card={card} index={index} onMove={onMove} />
          ))}

          {cards.length === 0 ? (
            <li className="flex flex-1 items-center justify-center px-2 py-6 text-center text-xs text-muted-foreground">
              Nothing here
            </li>
          ) : null}
        </ul>
      </SortableContext>
    </section>
  );
}
