"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, MessageSquare, BellRing } from "lucide-react";
import Link from "next/link";

import { MoveCardMenu } from "@/components/board/move-card-menu";
import { MatchBadge } from "@/components/matches/match-badge";
import type { ApplicationStatus } from "@/generated/prisma/enums";
import { SOURCE_LABELS } from "@/lib/applications/constants";
import { formatDate, formatSalaryRange } from "@/lib/format";
import { cn } from "@/lib/utils";

export type BoardCardData = {
  id: string;
  company: string;
  role: string;
  status: ApplicationStatus;
  source: keyof typeof SOURCE_LABELS;
  location: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string;
  appliedAt: Date | null;
  position: number;
  contactCount: number;
  reminderCount: number;
  /** Score of the most recent resume match, if one has been run. */
  matchScore: number | null;
};

export function BoardCard({
  card,
  onMove,
  index = 0,
  isDragOverlay = false,
}: {
  card: BoardCardData;
  onMove: (id: string, status: ApplicationStatus) => void;
  /** Position in its column, used only to stagger the entrance. */
  index?: number;
  isDragOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, data: { type: "card", status: card.status } });

  const salary = formatSalaryRange(card.salaryMin, card.salaryMax, card.salaryCurrency);

  return (
    /*
      Two elements, two jobs. dnd-kit owns the <li>'s transform while a card
      is being dragged or displaced, so nothing else may write one there —
      the entrance animation and the hover lift live on the box inside it,
      where their transforms cannot fight the drag.
    */
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <div
        /* Capped so a long column still finishes arriving promptly. */
        style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
        className={cn(
          // A card here because it is genuinely a movable object — the one
          // place in the app where a container earns its border.
          "group/card rounded-xl border bg-card text-card-foreground",
          "transition-[box-shadow,transform,border-color] duration-200 ease-out",
          "shadow-[0_1px_2px_rgb(20_20_20/0.04)] dark:shadow-none",
          !isDragOverlay &&
            "animate-rise hover:-translate-y-0.5 hover:border-strong hover:shadow-[0_2px_4px_rgb(20_20_20/0.05),0_12px_24px_-8px_rgb(20_20_20/0.12)] dark:hover:shadow-none",
          isDragging && "opacity-35",
          isDragOverlay &&
            "rotate-[1.5deg] scale-[1.02] shadow-[0_8px_16px_rgb(20_20_20/0.1),0_24px_48px_-12px_rgb(20_20_20/0.22)]",
        )}
      >
        <div className="flex items-start gap-1 p-3">
          {/*
            Only this handle starts a drag, so the card's links and menu stay
            clickable. dnd-kit's keyboard sensor binds to it too: focus it and
            press space to pick the card up, arrows to move, space to drop.
          */}
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="-ml-1 cursor-grab touch-none rounded-md p-1 text-muted-foreground opacity-60 transition-opacity focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none group-hover/card:opacity-100 active:cursor-grabbing"
            aria-label={`Reorder ${card.company} ${card.role}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical className="size-4" aria-hidden />
          </button>

          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/applications/${card.id}`}
                className="text-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {card.company}
              </Link>
              {card.matchScore === null ? null : <MatchBadge score={card.matchScore} />}
            </div>
            <p className="truncate text-xs text-muted-foreground">{card.role}</p>

            {/*
              Facts separated by space, not by middle dots: a row of "A · B · C"
              is template chrome, and the gaps read as clearly on their own.
            */}
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              <span>{SOURCE_LABELS[card.source]}</span>
              {card.location ? <span className="truncate">{card.location}</span> : null}
              {salary ? <span>{salary}</span> : null}
            </div>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {card.appliedAt ? <span>Applied {formatDate(card.appliedAt)}</span> : null}
              {card.contactCount > 0 ? (
                <span className="flex items-center gap-1">
                  <MessageSquare className="size-3" aria-hidden />
                  <span className="sr-only">Contacts: </span>
                  {card.contactCount}
                </span>
              ) : null}
              {card.reminderCount > 0 ? (
                <span className="flex items-center gap-1">
                  <BellRing className="size-3" aria-hidden />
                  <span className="sr-only">Reminders: </span>
                  {card.reminderCount}
                </span>
              ) : null}
            </div>
          </div>

          {/* The pointer-free path to the same outcome as a drag. */}
          <MoveCardMenu card={card} onMove={onMove} />
        </div>
      </div>
    </li>
  );
}
