import { memo } from "react";

import { Crown, Users, X } from "lucide-react";

import { cn } from "@/lib/utils";

import { Input } from "@/components/ui/input";

import type { BuilderPlayer } from "./index";
import CapBadge from "@/components/cap-badge";

interface TeamProps {
  index: number;
  team: { name: string; players: BuilderPlayer[] };
  showPoints: boolean;
  /** Players on both teams, tagged "Both". */
  sharedIds: Set<string>;
  /** Win chance in %, shown next to the name once players are sorted by form. */
  winChance?: number;
  // eslint-disable-next-line no-unused-vars
  onRename: (name: string) => void;
  // eslint-disable-next-line no-unused-vars
  onRemove: (playerId: string) => void;
  // eslint-disable-next-line no-unused-vars
  onMakeCaptain: (playerId: string) => void;
  otherTeamName: string;
  /** Tap a name: also play for the other team (or stop). */
  // eslint-disable-next-line no-unused-vars
  onToggleBoth: (player: BuilderPlayer) => void;
}

export const TeamContainer = memo(function Team({
  index,
  team,
  showPoints,
  sharedIds,
  winChance,
  onRename,
  onRemove,
  onMakeCaptain,
  otherTeamName,
  onToggleBoth,
}: TeamProps) {
  const accent = index === 0 ? "bg-primary" : "bg-amber-500";
  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-center gap-1.5 border-b py-1.5 pl-2 pr-1.5">
        <span className={cn("size-2.5 shrink-0 rounded-full", accent)} />
        <Input
          value={team.name}
          onChange={(e) => onRename(e.target.value)}
          aria-label={`Team ${index + 1} name`}
          className="h-8 min-w-0 flex-1 border-transparent px-1 font-semibold shadow-none hover:border-input focus-visible:border-input"
        />
        <span
          className={cn(
            "flex shrink-0 items-center gap-0.5 text-xs tabular-nums text-muted-foreground",
            // Too tight on phones next to the win chance; the team's own list shows who's in.
            winChance !== undefined && "hidden sm:flex",
          )}
          title={`${team.players.length} player${team.players.length === 1 ? "" : "s"}`}
        >
          <Users className="size-3" />
          {team.players.length}
        </span>
        {winChance !== undefined && (
          <span
            className={cn(
              "shrink-0 rounded-md px-1 py-0.5 text-[11px] font-semibold tabular-nums",
              index === 0
                ? "bg-primary/10 text-primary"
                : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
            )}
            title="Winning chance"
            aria-label={`Winning chance ${winChance}%`}
          >
            {winChance}%
          </span>
        )}
      </div>
      <ul className="h-32 overflow-y-auto overscroll-contain p-1 sm:h-48">
        {team.players.map((player, i) => (
          <li
            key={player.id}
            className="group flex items-center gap-0.5 rounded-md pl-0.5 hover:bg-muted/60"
          >
            <button
              type="button"
              onClick={() => onMakeCaptain(player.id)}
              className={cn(
                "flex size-6 shrink-0 items-center justify-center rounded",
                i === 0
                  ? "text-amber-500"
                  : "text-muted-foreground/30 hover:text-amber-500",
              )}
              aria-label={
                i === 0
                  ? `${player.name} is captain`
                  : `Make ${player.name} captain`
              }
              title={i === 0 ? "Captain" : "Make captain"}
            >
              <Crown className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggleBoth(player)}
              className="flex min-w-0 flex-1 items-center gap-1 self-stretch text-left text-sm"
              aria-pressed={sharedIds.has(player.id)}
              aria-label={
                sharedIds.has(player.id)
                  ? `${player.name} plays for both teams: tap to remove from ${otherTeamName}`
                  : `Also add ${player.name} to ${otherTeamName}`
              }
              title={sharedIds.has(player.id) ? `Remove from ${otherTeamName}` : `Also play for ${otherTeamName}`}
            >
              <span className="truncate">{player.name}</span>
              <CapBadge playerId={player.id} />
              {sharedIds.has(player.id) && (
                <span className="shrink-0 rounded bg-foreground px-1 text-[10px] font-semibold text-background">
                  Both
                </span>
              )}
            </button>
            {showPoints && (
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                {Math.round(player.points ?? 0)}
              </span>
            )}
            <button
              type="button"
              onClick={() => onRemove(player.id)}
              className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Remove ${player.name}`}
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
        {!team.players.length && (
          <li className="flex h-full items-center justify-center px-2 text-center text-xs text-muted-foreground">
            Tap on a player below to add them here
          </li>
        )}
      </ul>
    </li>
  );
});
