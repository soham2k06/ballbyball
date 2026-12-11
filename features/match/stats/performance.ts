import {
  battingLine,
  bowlingLine,
  fieldingLine,
  hasBatted,
  type MatchResult,
  type MatchState,
} from "@/lib/scoring";
import type { PlayerPerformance } from "@/types";

/** Per-player performance in one match (used for top performers and player of the match). */
export function matchPerformances(
  match: { teams: { name: string; players: { id: string; name: string }[] }[] },
  state: MatchState,
  result: MatchResult | null,
): PlayerPerformance[] {
  const all = [...state.innings[0].balls, ...state.innings[1].balls];
  const out: PlayerPerformance[] = [];

  match.teams.forEach((team, teamIndex) => {
    for (const p of team.players) {
      const bat = battingLine(all, p.id);
      const spells = state.innings.map((inn) => bowlingLine(inn.balls, p.id));
      const bowl = {
        balls: spells.reduce((a, s) => a + s.balls, 0),
        runs: spells.reduce((a, s) => a + s.runs, 0),
        wickets: spells.reduce((a, s) => a + s.wickets, 0),
        maidens: spells.reduce((a, s) => a + s.maidens, 0),
      };
      const field = fieldingLine(all, p.id);
      const batted = hasBatted(p.id, all);
      if (!batted && !bowl.balls && !bowl.wickets && !field.catches && !field.runOuts && !field.stumpings)
        continue;

      out.push({
        playerId: p.id,
        name: p.name,
        team: team.name,
        runsScored: bat.runs,
        ballsFaced: bat.balls,
        strikeRate: bat.balls ? (bat.runs / bat.balls) * 100 : 0,
        fours: bat.fours,
        sixes: bat.sixes,
        thirties: bat.runs >= 30 && bat.runs < 50 ? 1 : 0,
        fifties: bat.runs >= 50 && bat.runs < 100 ? 1 : 0,
        centuries: bat.runs >= 100 ? 1 : 0,
        isDuck: bat.isOut && bat.runs === 0,
        wicketsTaken: bowl.wickets,
        ballsBowled: bowl.balls,
        runConceded: bowl.runs,
        economy: bowl.balls ? (bowl.runs / bowl.balls) * 6 : 0,
        maidens: bowl.maidens,
        is2: bowl.wickets === 2,
        is3: bowl.wickets >= 3,
        catches: field.catches,
        runOuts: field.runOuts,
        stumpings: field.stumpings,
        matchesPlayed: 1,
        inningsPlayed: batted ? 1 : 0,
        matchesWon: result && result.winner === teamIndex ? 1 : 0,
        points: 0,
      });
    }
  });
  return out;
}

/** Is the player not out across the match (for the "*" marker)? */
export const isNotOut = (state: MatchState, playerId: string) =>
  !battingLine([...state.innings[0].balls, ...state.innings[1].balls], playerId).isOut;
