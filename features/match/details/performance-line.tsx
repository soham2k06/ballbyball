import { oversStr, type MatchState } from "@/lib/scoring";
import type { PlayerPerformance } from "@/types";

import { isNotOut } from "@/features/match/stats/performance";

const count = (n: number, one: string, many = `${one}s`) =>
  n ? `${n} ${n === 1 ? one : many}` : null;

/** What a player did in the match, e.g. "34* (20) · 12/2 (2) · 1 catch". */
function PerformanceLine({
  player: p,
  state,
}: {
  player: PlayerPerformance;
  state: MatchState;
}) {
  return [
    p.inningsPlayed
      ? `${p.runsScored}${isNotOut(state, p.playerId) ? "*" : ""} (${p.ballsFaced})`
      : null,
    p.ballsBowled || p.runConceded || p.wicketsTaken
      ? `${p.runConceded}/${p.wicketsTaken} (${oversStr(p.ballsBowled)})`
      : null,
    count(p.catches, "catch", "catches"),
    count(p.stumpings, "stumping"),
    count(p.runOuts, "run out"),
  ]
    .filter(Boolean)
    .join(" · ");
}

export default PerformanceLine;
