import { bowlingLine, oversStr, type Ball } from "@/lib/scoring";
import type { PlayerSimplified } from "@/types";

interface BowlerScoresProps {
  player: PlayerSimplified | undefined;
  /** Balls of the current innings. */
  balls: Ball[];
}

function BowlerScores({ player, balls }: BowlerScoresProps) {
  const line = player ? bowlingLine(balls, player.id) : null;
  return (
    <div className="flex w-full flex-col gap-1 rounded-md bg-muted p-2 text-lg">
      <div className="flex border-b border-muted-foreground/20 pb-1 text-sm font-bold text-muted-foreground">
        <div className="mr-4 w-full max-w-28 text-left text-[13px] uppercase">bowling</div>
        <div className="grid w-full grid-cols-[1fr_1fr_1fr_auto] gap-2 text-xs">
          <div className="text-center">O</div>
          <div className="text-center">W</div>
          <div className="text-center">R</div>
          <div className="min-w-14 text-center">ECON</div>
        </div>
      </div>
      {line && (
        <div className="flex items-center text-sm">
          <div className="mr-4 w-full max-w-28 truncate text-[13px] font-bold">{player?.name}</div>
          <div className="grid w-full grid-cols-[1fr_1fr_1fr_auto] gap-2">
            <div className="text-center text-xs tabular-nums">{oversStr(line.balls)}</div>
            <div className="text-center text-xs tabular-nums">{line.wickets}</div>
            <div className="text-center text-xs tabular-nums">{line.runs}</div>
            <div className="min-w-14 text-center text-xs tabular-nums">{line.economy}</div>
          </div>
        </div>
      )}
    </div>
  );
}

export default BowlerScores;
