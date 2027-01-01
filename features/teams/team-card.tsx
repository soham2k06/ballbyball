import { Player } from "@prisma/client";
import { Crown, Edit, MoreVertical, Trash2 } from "lucide-react";

import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { cn } from "@/lib/utils";
import type { TeamRecord, TeamWithPlayers } from "@/types";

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
  /** Results in the matches that count. */
  record?: TeamRecord;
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
  // eslint-disable-next-line no-unused-vars
  setOpen: (open: boolean) => void;
}

const STACK = 4;

function TeamCard({
  team,
  record,
  handleUpdateClick,
  setTeamToDelete,
  setShowingTeam,
  setOpen,
}: TeamProps) {
  const { canEdit } = useCanEdit();
  const players = team.players ?? [];
  const captain = players.find((p) => p.id === team.captain);
  const shown = players.slice(0, STACK);
  // Ties count as half a win.
  const winRate =
    record && record.played
      ? Math.round(((record.won + record.tied / 2) / record.played) * 100)
      : null;

  function handleViewTeam() {
    setShowingTeam({ players, captainId: team.captain, name: team.name });
    setOpen(true);
  }

  return (
    <li className="surface relative flex items-stretch transition-colors hover:border-primary/40">
      <button
        type="button"
        onClick={handleViewTeam}
        className="flex min-w-0 flex-1 flex-col gap-3 rounded-2xl p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="min-w-0 pr-6">
          <h3 className="truncate text-base font-semibold leading-tight">
            {team.name}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs tabular-nums text-muted-foreground">
            <span>
              {players.length} player{players.length === 1 ? "" : "s"}
            </span>
            {record && record.played > 0 && (
              <>
                <span aria-hidden>·</span>
                <span
                  title={`Won ${record.won}, lost ${record.lost}${record.tied ? `, tied ${record.tied}` : ""} of ${record.played} finished matches`}
                >
                  <span className="font-medium text-foreground">
                    {record.won}
                  </span>
                  W{" "}
                  <span className="font-medium text-foreground">
                    {record.lost}
                  </span>
                  L
                  {record.tied > 0 && (
                    <>
                      {" "}
                      <span className="font-medium text-foreground">
                        {record.tied}
                      </span>
                      T
                    </>
                  )}
                </span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-px text-[11px] font-semibold",
                    winRate! >= 50
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {winRate}% won
                </span>
              </>
            )}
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

      {canEdit && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                size="icon"
                variant="ghost"
                className="absolute right-1.5 top-1.5 size-8"
                aria-label={`More actions for ${team.name}`}
              />
            }
          >
            <MoreVertical size={16} />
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
