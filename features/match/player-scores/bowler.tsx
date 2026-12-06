import { bowlingLine, oversStr, type Ball } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { PlayerSimplified } from "@/types";

import { PLAYER_ROW, ROW, TableHead } from "./batsman";

export const BOWLING_COLS = ["O", "M", "R", "W", "Econ"];
export const BowlingHead = () => <TableHead title="Bowling" cols={BOWLING_COLS} />;

interface BowlerScoresProps {
  player: PlayerSimplified | undefined;
  /** Balls of the current innings. */
  balls: Ball[];
}

function BowlerScores({ player, balls }: BowlerScoresProps) {
  const line = player ? bowlingLine(balls, player.id) : null;
  return (
    <div className="py-1.5">
      <BowlingHead />
      {player && line ? (
        <div className={cn(ROW, PLAYER_ROW)}>
          <span className="flex min-w-0 items-center gap-1.5 text-left">
            <span className="size-1.5 shrink-0" />
            <span className="truncate font-semibold">{player.name}</span>
          </span>
          <span>{oversStr(line.balls)}</span>
          <span className="text-muted-foreground">{line.maidens}</span>
          <span>{line.runs}</span>
          <span className="font-bold">{line.wickets}</span>
          <span className="text-muted-foreground">{line.economy}</span>
        </div>
      ) : (
        <p className="px-3 py-1 text-sm text-muted-foreground">No bowler selected</p>
      )}
    </div>
  );
}

export default BowlerScores;
