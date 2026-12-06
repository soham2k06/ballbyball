import { Player } from "@prisma/client";
import { Crown, Edit, MoreVertical, Trash2 } from "lucide-react";

import { TeamWithPlayers } from "@/types";

import { Initials } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TeamProps {
  team: TeamWithPlayers;
  // eslint-disable-next-line no-unused-vars
  handleUpdateClick: (team: TeamWithPlayers) => void;
  // eslint-disable-next-line no-unused-vars
  setTeamToDelete: (id: string | undefined) => void;
  // eslint-disable-next-line no-unused-vars
  setShowingTeam: (team: {
    players: Player[];
    captainId: string | null;
    name: string;
  }) => void;
  userRef: string | null;
  // eslint-disable-next-line no-unused-vars
  setOpen: (open: boolean) => void;
}

const STACK = 4;

function TeamCard({
  team,
  handleUpdateClick,
  setTeamToDelete,
  setShowingTeam,
  setOpen,
  userRef,
}: TeamProps) {
  const players = team.players ?? [];
  const captain = players.find((p) => p.id === team.captain);
  const shown = players.slice(0, STACK);

  function handleViewTeam() {
    setShowingTeam({ players, captainId: team.captain, name: team.name });
    setOpen(true);
  }

  return (
    <li className="relative flex items-stretch rounded-xl border bg-card text-card-foreground shadow-sm transition-colors hover:border-primary/40">
      <button
        type="button"
        onClick={handleViewTeam}
        className="flex min-w-0 flex-1 flex-col gap-3 rounded-xl p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="min-w-0 pr-6">
          <h3 className="truncate text-base font-semibold leading-tight">
            {team.name}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            {players.length} player{players.length === 1 ? "" : "s"}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex -space-x-2">
            {shown.map((p) => (
              <Initials
                key={p.id}
                name={p.name}
                className="size-7 border-2 border-card bg-secondary text-[10px] text-secondary-foreground"
              />
            ))}
            {players.length > STACK && (
              <span className="flex size-7 items-center justify-center rounded-full border-2 border-card bg-muted text-[10px] font-bold text-muted-foreground">
                +{players.length - STACK}
              </span>
            )}
          </div>
          {captain && (
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <Crown className="size-3.5 shrink-0 text-amber-500" />
              <span className="truncate">{captain.name}</span>
            </span>
          )}
        </div>
      </button>

      {!userRef && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              className="absolute right-1.5 top-1.5 size-8"
              aria-label={`More actions for ${team.name}`}
            >
              <MoreVertical size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => handleUpdateClick(team)}>
              <Edit /> Edit
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => setTeamToDelete(team.id)}
            >
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}

export default TeamCard;
