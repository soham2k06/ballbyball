import { Player } from "@prisma/client";
import { Crown, Users } from "lucide-react";

import { Initials } from "@/components/list-page";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import CapBadge from "@/components/cap-badge";

interface TeamPlayersProps {
  showingTeam:
    | { players: Player[]; captainId: string | null; name: string }
    | undefined;
  onClose: () => void;
  open: boolean;
}

function TeamPlayers({ showingTeam, onClose, open }: TeamPlayersProps) {
  const { players = [], captainId, name = "" } = showingTeam ?? {};
  const captain = players.find((p) => p.id === captainId);
  // Captain first, then everyone else in squad order.
  const ordered = captain ? [captain, ...players.filter((p) => p.id !== captain.id)] : players;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="gap-0 p-0 sm:p-0">
        <DialogHeader className="flex-row items-center gap-3 space-y-0 border-b p-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-bold uppercase text-primary-foreground">
            {name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((w) => w[0])
              .join("")}
          </span>
          <div className="min-w-0">
            <DialogTitle className="truncate">{name}</DialogTitle>
            <DialogDescription className="mt-0.5 flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1">
                <Users className="size-3.5" /> {players.length} player{players.length === 1 ? "" : "s"}
              </span>
              {captain && (
                <span className="flex min-w-0 items-center gap-1">
                  <Crown className="size-3.5 shrink-0 text-amber-500" />
                  <span className="truncate">{captain.name}</span>
                </span>
              )}
            </DialogDescription>
          </div>
        </DialogHeader>

        {ordered.length ? (
          <ul className="grid max-h-[60dvh] grid-cols-1 gap-1.5 overflow-y-auto p-3 min-[420px]:grid-cols-2">
            {ordered.map((player, i) => {
              const isCaptain = player.id === captain?.id;
              return (
                <li
                  key={player.id}
                  className="flex items-center gap-2.5 rounded-xl border bg-card px-2.5 py-2"
                >
                  <Initials name={player.name} className="size-8 text-[11px]" />
                  <span className="flex min-w-0 flex-1 items-center gap-1 text-sm font-medium">
                    <span className="truncate">{player.name}</span>
                    <CapBadge playerId={player.id} />
                  </span>
                  {isCaptain ? (
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                      <Crown className="size-3" /> C
                    </span>
                  ) : (
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">#{i + 1}</span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-8 text-center text-sm text-muted-foreground">No players in this team.</p>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default TeamPlayers;
