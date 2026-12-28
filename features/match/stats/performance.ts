import {
  battingLine,
  bowlingLine,
  fieldingLine,
  hasBatted,
  sharedPlayerIds,
  type MatchResult,
  type MatchState,
} from "@/lib/scoring";
import { calcBestPerformance } from "@/lib/utils";
import type { PlayerPerformance } from "@/types";

/** Per-player performance in one match (used for top performers and player of the match). */
export function matchPerformances(
  match: { teams: { name: string; players: { id: string; name: string }[] }[] },
  state: MatchState,
  result: MatchResult | null,
): PlayerPerformance[] {
  const out: PlayerPerformance[] = [];
  const shared = new Set(
    sharedPlayerIds(match.teams.map((t) => ({ playerIds: t.players.map((p) => p.id) }))),
  );

  match.teams.forEach((team, teamIndex) => {
    // teams[i] bats in innings i. A player on both sides gets one line per side,
    // each from only that side's innings; everyone else is counted across the
    // whole match (their roster may have changed since).
    const own = (id: string, batting: boolean) =>
      shared.has(id) ? [state.innings[batting ? teamIndex : 1 - teamIndex]] : state.innings;
    for (const p of team.players) {
      const batBalls = own(p.id, true).flatMap((inn) => inn.balls);
      const fieldBalls = own(p.id, false).flatMap((inn) => inn.balls);
      const bat = battingLine(batBalls, p.id);
      const spells = own(p.id, false).map((inn) => bowlingLine(inn.balls, p.id));
      const bowl = {
        balls: spells.reduce((a, s) => a + s.balls, 0),
        runs: spells.reduce((a, s) => a + s.runs, 0),
        wickets: spells.reduce((a, s) => a + s.wickets, 0),
        maidens: spells.reduce((a, s) => a + s.maidens, 0),
      };
      const field = fieldingLine(fieldBalls, p.id);
      const batted = hasBatted(p.id, batBalls);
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

/**
 * Everyone's MVP points in a finished match, best first, with the two awards:
 * player of the match (top of the list) and best fighter (top of the losing side).
 * Whoever is already player of the match can't also be the fighter, so the award
 * goes to the next best of the losing side. A tie has no losers, so no fighter.
 */
export function matchAwards(
  match: Parameters<typeof matchPerformances>[0],
  state: MatchState,
  result: MatchResult,
): { ranking: PlayerPerformance[]; potm: PlayerPerformance | null; fighter: PlayerPerformance | null } {
  const ranking = calcBestPerformance({ playersPerformance: matchPerformances(match, state, result) });
  const potm = ranking[0] ?? null;
  const losers = result.winner === -1 ? null : state.setup.teams[1 - result.winner].name;
  const fighter = ranking.find((p) => p.team === losers && p.playerId !== potm?.playerId) ?? null;
  return { ranking, potm, fighter };
}

/** Is the player not out across the match (for the "*" marker)? */
export const isNotOut = (state: MatchState, playerId: string) =>
  !battingLine([...state.innings[0].balls, ...state.innings[1].balls], playerId).isOut;
