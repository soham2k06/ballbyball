import type { LucideIcon } from "lucide-react";

import type { MatchState } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { PlayerPerformance } from "@/types";

import CapBadge from "@/components/cap-badge";

import { PlayerName } from "@/features/players/profile/player-profile";

import PerformanceLine from "./performance-line";

const TONES = {
  amber: {
    card: "border-amber-500/30 bg-amber-500/10",
    icon: "bg-amber-500/20 text-amber-600 dark:text-amber-400",
    text: "text-amber-700 dark:text-amber-400",
  },
  rose: {
    card: "border-rose-500/30 bg-rose-500/10",
    icon: "bg-rose-500/20 text-rose-600 dark:text-rose-400",
    text: "text-rose-700 dark:text-rose-400",
  },
} as const;

/** One award of a finished match: who got it, what they did and their points. */
function AwardCard({
  title,
  icon: Icon,
  tone,
  player,
  state,
}: {
  title: string;
  icon: LucideIcon;
  tone: keyof typeof TONES;
  player: PlayerPerformance;
  state: MatchState;
}) {
  const t = TONES[tone];
  return (
    <div
      className={cn(
        "relative flex items-center gap-3 rounded-xl border p-3",
        t.card,
      )}
    >
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full",
          t.icon,
        )}
      >
        <Icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "text-[11px] font-bold uppercase tracking-wide",
            t.text,
          )}
        >
          {title}
        </p>
        <p className="truncate font-semibold">
          <PlayerName
            id={player.playerId}
            name={player.name}
            fill
            className="after:rounded-xl"
          />
          <CapBadge playerId={player.playerId} className="mx-1" />{" "}
          <span className="text-sm font-normal text-muted-foreground">
            ({player.team})
          </span>
        </p>
        <p className="text-sm tabular-nums text-muted-foreground">
          <PerformanceLine player={player} state={state} />
        </p>
      </div>
      <span
        className={cn(
          "shrink-0 self-start text-sm font-semibold tabular-nums",
          t.text,
        )}
      >
        {player.points} pts
      </span>
    </div>
  );
}

export default AwardCard;
