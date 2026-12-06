import { battingLine, type Ball, type Lineup } from "@/lib/scoring";
import type { PlayerSimplified } from "@/types";

interface BatsmanScoresProps {
  players: PlayerSimplified[];
  lineup: Lineup;
  /** Balls of the current innings. */
  balls: Ball[];
}

function BatsmanScores({ players, lineup, balls }: BatsmanScoresProps) {
  const ids = [lineup.strikerId, lineup.nonStrikerId].filter((id): id is string => !!id);

  return (
    <div className="flex w-full flex-col justify-between gap-1 rounded-md bg-muted p-2 text-lg">
      <div className="flex border-b border-muted-foreground/20 pb-1 text-sm font-bold text-muted-foreground">
        <div className="mr-4 w-full max-w-28 text-left text-[13px] uppercase">batting</div>
        <div className="grid w-full grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2 text-xs">
          <div className="text-center">R</div>
          <div className="text-center">B</div>
          <div className="text-center">4s</div>
          <div className="text-center">6s</div>
          <div className="min-w-8 text-center">SR</div>
        </div>
      </div>
      {ids.map((id) => {
        const player = players.find((p) => p.id === id);
        const line = battingLine(balls, id);
        return (
          <div key={id} className="flex items-center text-sm">
            <div className="mr-4 flex w-full max-w-28 text-[13px] font-bold">
              <p className="max-w-28 truncate">{player?.name ?? "Unknown"}</p>
              {id === lineup.strikerId && "*"}
            </div>
            <div className="grid w-full grid-cols-[1fr_1fr_1fr_1fr_auto] gap-2">
              <div className="text-center text-xs tabular-nums">{line.runs}</div>
              <div className="text-center text-xs tabular-nums">{line.balls}</div>
              <div className="text-center text-xs tabular-nums">{line.fours}</div>
              <div className="text-center text-xs tabular-nums">{line.sixes}</div>
              <div className="min-w-8 text-center text-xs tabular-nums">{line.strikeRate}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default BatsmanScores;
