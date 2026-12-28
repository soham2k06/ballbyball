import { bowlingLine, oversStr, type Ball } from "@/lib/scoring";
import type { PlayerSimplified } from "@/types";

import { NameCell, PlayerRow, TableHead } from "./batsman";
import CapBadge from "@/components/cap-badge";

export const BOWLING_COLS = ["O", "M", "R", "W", "Econ"];
export const BowlingHead = () => <TableHead title="Bowling" cols={BOWLING_COLS} />;

interface BowlerScoresProps {
  player: PlayerSimplified | undefined;
  /** Balls of the current innings. */
  balls: Ball[];
  /** Makes the row tappable, e.g. to change the bowler. */
  onSelect?: () => void;
}

function BowlerScores({ player, balls, onSelect }: BowlerScoresProps) {
  const line = player ? bowlingLine(balls, player.id) : null;
  return (
    <div className="py-1.5">
      <BowlingHead />
      {player && line ? (
        <PlayerRow onSelect={onSelect} label={`Change bowler (${player.name})`}>
          <span className="flex min-w-0 items-center gap-1.5 text-left">
            <span className="size-1.5 shrink-0" />
            <NameCell id={player.id} name={player.name} plain={!!onSelect} className="truncate font-semibold" />
            <CapBadge playerId={player.id} />
          </span>
          <span>{oversStr(line.balls)}</span>
          <span className="text-muted-foreground">{line.maidens}</span>
          <span>{line.runs}</span>
          <span className="font-bold">{line.wickets}</span>
          <span className="text-muted-foreground">{line.economy}</span>
        </PlayerRow>
      ) : (
        <p className="px-3 py-1 text-sm text-muted-foreground">No bowler selected</p>
      )}
    </div>
  );
}

export default BowlerScores;
