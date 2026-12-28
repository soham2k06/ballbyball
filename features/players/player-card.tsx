import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Player } from "@prisma/client";
import { useNavigate } from "@tanstack/react-router";
import {
  Edit,
  GripVertical,
  LandPlot,
  MoreVertical,
  Trash2,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { cn } from "@/lib/utils";
import { UpdatePlayerSchema } from "@/lib/validation/player";

import { Initials } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import CapBadge from "@/components/cap-badge";

import { useOpenProfile } from "./profile/player-profile";

interface PlayerProps {
  player: Player;
  // eslint-disable-next-line no-unused-vars
  setPlayerToDelete: (playerId: string) => void;
  // eslint-disable-next-line no-unused-vars
  setPlayerToUpdate: (player: UpdatePlayerSchema) => void;
  // eslint-disable-next-line no-unused-vars
  setPlayerMatchesOpen: (playerId: string) => void;
  isSorting: boolean;
  /** 1-based position, shown while reordering. */
  position?: number;
}

function PlayerCard({
  player,
  isSorting,
  position,
  setPlayerToDelete,
  setPlayerToUpdate,
  setPlayerMatchesOpen,
}: PlayerProps) {
  const { canEdit } = useCanEdit();
  const openProfile = useOpenProfile();
  const navigate = useNavigate();
  const userRef = useUserRef();
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: player.id, disabled: !isSorting });

  const optimistic = player.id.includes("optimistic");

  if (isSorting) {
    return (
      <li
        ref={setNodeRef}
        style={{ transform: CSS.Transform.toString(transform), transition }}
        className={cn(
          "flex select-none items-center gap-1 rounded-lg border border-dashed border-primary/50 bg-card py-0.5 pl-0.5 pr-2.5 shadow-sm",
          isDragging &&
            "relative z-10 border-solid border-primary shadow-lg ring-2 ring-primary/30",
        )}
      >
        {/* Only the handle drags, so swiping the rest of the row scrolls the page. */}
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Drag to move ${player.name}`}
          className="flex size-10 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing active:text-primary"
        >
          <GripVertical className="size-5" />
        </button>
        <span className="w-5 shrink-0 text-right text-xs font-semibold tabular-nums text-muted-foreground">
          {position}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {player.name}
        </span>
      </li>
    );
  }

  return (
    <li className="relative flex items-center rounded-lg border bg-card text-card-foreground transition-colors hover:border-primary/40">
      <button
        type="button"
        onClick={() => openProfile?.({ id: player.id, name: player.name })}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1.5 pl-2 pr-10 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Initials name={player.name} className="size-7 text-[10px]" />
        <span className="flex min-w-0 flex-1 items-center gap-1">
          <span className="truncate text-sm font-medium">{player.name}</span>
          <CapBadge playerId={player.id} />
        </span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon"
              variant="ghost"
              className="absolute right-0.5 size-8"
              aria-label={`More actions for ${player.name}`}
            />
          }
        >
          <MoreVertical size={16} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() =>
              navigate({
                to: "/players/$playerId",
                params: { playerId: player.id },
                search: { user: userRef ?? undefined },
              })
            }
          >
            <UserRound /> View full profile
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setPlayerMatchesOpen(player.id)}>
            <LandPlot /> Matches
          </DropdownMenuItem>
          {canEdit && (
            <>
              <DropdownMenuItem
                onClick={() => {
                  if (optimistic)
                    return toast.error(
                      "Error updating player, please reload and try again",
                    );
                  setPlayerToUpdate(player);
                }}
              >
                <Edit /> Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={() => {
                  if (optimistic)
                    return toast.error(
                      "Error deleting player, please reload and try again",
                    );
                  setPlayerToDelete(player.id);
                }}
              >
                <Trash2 /> Delete
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

export default PlayerCard;
