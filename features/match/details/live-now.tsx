import {
  currentInnings,
  isTeamWicket,
  splitOvers,
  teamRuns,
  type Lineup,
  type MatchState,
} from "@/lib/scoring";
import type { PlayerSimplified } from "@/types";

import BatsmanScores from "@/features/match/player-scores/batsman";
import BowlerScores from "@/features/match/player-scores/bowler";
import BallSummary from "@/features/match/scorer/ball-summary";

import { PAIR } from "./layout";
import SectionCard from "./section-card";

const RECENT = 4;

/** What's happening in a live match: who's in, who's bowling, and the last few overs. */
function LiveNow({
  state,
  lineup,
  players,
}: {
  state: MatchState;
  lineup: Lineup;
  players: PlayerSimplified[];
}) {
  const inn = currentInnings(state);
  const overs = splitOvers(inn.balls)
    .map((balls, i) => ({ balls, number: i + 1 }))
    .slice(-RECENT)
    .reverse();
  const inPlay = !!(lineup.strikerId || lineup.nonStrikerId || lineup.bowlerId);
  if (!inPlay && !overs.length) return null;

  return (
    <div className={PAIR}>
      {inPlay && (
        <SectionCard
          title="At the crease"
          aside={
            <span className="text-muted-foreground">
              {inn.battingTeam.name}
            </span>
          }
        >
          <div className="divide-y">
            <BatsmanScores
              players={players}
              lineup={lineup}
              balls={inn.balls}
            />
            <BowlerScores
              player={players.find((p) => p.id === lineup.bowlerId)}
              balls={inn.balls}
            />
          </div>
        </SectionCard>
      )}
      {overs.length > 0 && (
        <SectionCard title="Recent overs">
          <ul className="divide-y">
            {overs.map(({ balls, number }) => {
              const wickets = balls.filter(isTeamWicket).length;
              return (
                <li
                  key={number}
                  className="flex items-center min-h-11 gap-3 px-4 py-2 text-sm"
                >
                  <span className="w-14 shrink-0 text-muted-foreground">
                    Over {number}
                  </span>
                  <ul className="flex min-w-0 flex-1 flex-wrap gap-1">
                    {balls.map((b) => (
                      <BallSummary key={b.seq} ball={b} size="xs" />
                    ))}
                  </ul>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {balls.reduce((n, b) => n + teamRuns(b), 0)}
                    {wickets > 0 && `/${wickets}`}
                  </span>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}

export default LiveNow;
