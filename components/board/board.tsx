"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { restrictToWindowEdges } from "@dnd-kit/modifiers";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { BoardCard, type BoardCardData } from "@/components/board/board-card";
import { BoardColumn } from "@/components/board/board-column";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { moveApplicationAction } from "@/lib/actions/applications";
import { APPLICATION_STATUSES, STATUS_LABELS } from "@/lib/applications/constants";
import { positionBetween } from "@/lib/applications/position";

function byPosition(a: BoardCardData, b: BoardCardData) {
  return a.position - b.position;
}

function cardsIn(cards: BoardCardData[], status: ApplicationStatus) {
  return cards.filter((card) => card.status === status).sort(byPosition);
}

export function Board({ initialCards }: { initialCards: BoardCardData[] }) {
  const [cards, setCards] = useState(initialCards);
  const [serverCards, setServerCards] = useState(initialCards);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Re-sync when the server sends fresh data (an edit elsewhere, a refresh).
  // Adjusting state during render rather than in an effect, so the board never
  // paints one frame of stale cards. React re-runs this component immediately
  // and discards the first pass.
  if (serverCards !== initialCards) {
    setServerCards(initialCards);
    setCards(initialCards);
  }

  const sensors = useSensors(
    // A small distance threshold so a click on a link is not read as a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const activeCard = cards.find((card) => card.id === draggingId) ?? null;

  /**
   * Persists a move, keeping the optimistic state only if the server agrees.
   */
  const persist = (
    next: BoardCardData[],
    previous: BoardCardData[],
    move: { id: string; status: ApplicationStatus; position: number },
  ) => {
    setCards(next);

    startTransition(async () => {
      const result = await moveApplicationAction(move);

      if (!result.ok) {
        // Put the board back exactly as it was rather than leaving a lie
        // on screen.
        setCards(previous);
        toast.error(result.message ?? "Could not move that card.");
        return;
      }

      // The column was renumbered server-side because the gaps had closed.
      // Take the new numbers so the next drop still lands where it looks.
      const positions = result.data.positions;

      if (positions) {
        const byId = new Map(positions.map((card) => [card.id, card.position]));

        setCards((current) =>
          current.map((card) =>
            byId.has(card.id) ? { ...card, position: byId.get(card.id)! } : card,
          ),
        );
      }
    });
  };

  /** Drop a card at the end of a column — used by the no-drag menu. */
  const moveToStatus = (id: string, status: ApplicationStatus) => {
    const previous = cards;
    const card = cards.find((item) => item.id === id);

    if (!card || card.status === status) {
      return;
    }

    const column = cardsIn(cards, status);
    const position = positionBetween(column.at(-1)?.position, undefined);

    const next = cards.map((item) =>
      item.id === id ? { ...item, status, position } : item,
    );

    persist(next, previous, { id, status, position });
    toast.success(`${card.company} moved to ${STATUS_LABELS[status]}`);
  };

  const onDragStart = (event: DragStartEvent) => {
    setDraggingId(String(event.active.id));
  };

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setDraggingId(null);

    if (!over) {
      return;
    }

    const activeId = String(active.id);
    const card = cards.find((item) => item.id === activeId);

    if (!card) {
      return;
    }

    // Dropping on a column header area gives a column id; dropping on another
    // card gives that card's id, and its column is the destination.
    const overData = over.data.current as { type?: string; status?: ApplicationStatus } | undefined;
    const overCard = cards.find((item) => item.id === String(over.id));
    const destination = overData?.status ?? overCard?.status;

    if (!destination) {
      return;
    }

    const column = cardsIn(cards, destination).filter((item) => item.id !== activeId);

    // Work out which neighbours the card landed between.
    let before: number | undefined;
    let after: number | undefined;

    if (overCard && overCard.id !== activeId) {
      const index = column.findIndex((item) => item.id === overCard.id);
      const sameColumn = card.status === destination;
      const movingDown = sameColumn && card.position < overCard.position;

      if (movingDown) {
        before = column[index]?.position;
        after = column[index + 1]?.position;
      } else {
        before = column[index - 1]?.position;
        after = column[index]?.position;
      }
    } else {
      before = column.at(-1)?.position;
    }

    const position = positionBetween(before, after);

    if (card.status === destination && position === card.position) {
      return;
    }

    const previous = cards;
    const next = cards.map((item) =>
      item.id === activeId ? { ...item, status: destination, position } : item,
    );

    persist(next, previous, { id: activeId, status: destination, position });
  };

  /** Spoken feedback for keyboard dragging. */
  const announcements: Announcements = {
    onDragStart: ({ active }) => {
      const card = cards.find((item) => item.id === String(active.id));
      return card ? `Picked up ${card.company}. Use the arrow keys to move it.` : undefined;
    },
    onDragOver: ({ active, over }) => {
      const card = cards.find((item) => item.id === String(active.id));
      const status = (over?.data.current as { status?: ApplicationStatus } | undefined)?.status;
      return card && status
        ? `${card.company} is over ${STATUS_LABELS[status]}.`
        : undefined;
    },
    onDragEnd: ({ active, over }) => {
      const card = cards.find((item) => item.id === String(active.id));
      const status = (over?.data.current as { status?: ApplicationStatus } | undefined)?.status;
      return card
        ? status
          ? `${card.company} dropped in ${STATUS_LABELS[status]}.`
          : `${card.company} returned to ${STATUS_LABELS[card.status]}.`
        : undefined;
    },
    onDragCancel: ({ active }) => {
      const card = cards.find((item) => item.id === String(active.id));
      return card ? `Move cancelled. ${card.company} stayed put.` : undefined;
    },
  };

  return (
    <DndContext
      /*
        A fixed id, or the markup does not survive hydration.

        dnd-kit derives the `aria-describedby` it puts on every draggable
        from a module-level counter, which starts at a different value on
        the server than in the browser — so the ids rendered into the HTML
        and the ids React expects disagree, and React discards the server
        markup for this whole subtree. There is exactly one board, so a
        constant is the right fix.
      */
      id="board"
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToWindowEdges]}
      accessibility={{ announcements }}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragCancel={() => setDraggingId(null)}
    >
      {/*
        Six columns squeezed into a laptop leaves cards too narrow to read a
        job title in. Scrolling sideways is what a board is expected to do, so
        the cards keep a workable width instead.
      */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {APPLICATION_STATUSES.map((status) => (
          <BoardColumn
            key={status}
            status={status}
            cards={cardsIn(cards, status)}
            onMove={moveToStatus}
          />
        ))}
      </div>

      {/* Follows the cursor so the card is visible outside its column. */}
      <DragOverlay>
        {activeCard ? (
          <ul className="w-72 list-none">
            <BoardCard card={activeCard} onMove={moveToStatus} isDragOverlay />
          </ul>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
