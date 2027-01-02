// One player's numbers, from the profile's match history.

import {
  battingLine,
  bowlingLine,
  careerBatting,
  careerBowling,
  careerDismissals,
  careerFielding,
  inningsTotals,
  playerInsights,
  playerRivals,
  sharedPlayerIds,
  type RecordBall,
} from "@/lib/scoring";
import { fielderOf } from "@/lib/scoring/rules";
import type { PlayerInsightsResponse, PlayerMatches, PlayerStats } from "@/types";

import type { History, HistoryMatch } from "./format";
import { awardsOf } from "./records";

export const onRoster = (m: HistoryMatch, id: string) =>
  m.setup.teams.some((t) => t.playerIds.includes(id));

/** Null when the profile has no such player. */
export function playerStats(history: History, id: string): PlayerStats | null {
  const name = history.players.get(id);
  if (name === undefined) return null;

  // Their balls count even in matches whose teams they've since left.
  const batBalls: RecordBall[] = [];
  const bowlBalls: RecordBall[] = [];
  const fieldBalls: RecordBall[] = [];
  for (const m of history.matches)
    for (const b of m.balls) {
      const ball = { ...b, matchId: m.id };
      if (b.batsmanId === id || b.wicket?.playerOutId === id) batBalls.push(ball);
      if (b.bowlerId === id) bowlBalls.push(ball);
      if (fielderOf(b) === id) fieldBalls.push(ball);
    }

  const matches = history.matches.filter((m) => onRoster(m, id));
  // On both rosters: one appearance per side, winning with one and losing with the other.
  const bothSides = matches.filter((m) => sharedPlayerIds(m.setup.teams).includes(id));
  const ended = matches.filter((m) => m.hasEnded);
  const awards = ended.map(awardsOf);
  const matchesWon = ended.filter((m) => {
    const w = m.result?.winner;
    return (w === 0 || w === 1) && m.setup.teams[w].playerIds.includes(id);
  }).length;

  const bat = careerBatting(id, batBalls);
  const bowl = careerBowling(id, bowlBalls);
  const rivals = playerRivals(id, batBalls, bowlBalls);
  const named = <T extends { id: string }>(r: T | null) =>
    r && { ...r, name: history.players.get(r.id) ?? "Unknown" };

  return {
    name,
    matchesPlayed: matches.length + bothSides.length,
    distinctMatches: matches.length,
    batting: {
      runs: bat.runs,
      balls: bat.balls,
      wickets: bat.outs,
      ducks: bat.ducks,
      twenties: bat.twenties,
      thirties: bat.thirties,
      fifties: bat.fifties,
      centuries: bat.centuries,
      highestScore: bat.highest,
      boundaryRate: bat.boundaryRate,
      dotsPlayed: bat.dots,
      singles: bat.singles,
      fours: bat.fours,
      sixes: bat.sixes,
    },
    bowling: {
      runs: bowl.runs,
      balls: bowl.balls,
      wickets: bowl.wickets,
      maidens: bowl.maidens,
      dotBalls: bowl.dots,
      bestSpell: bowl.bestSpell ?? { wickets: 0, runs: 0, balls: 0 },
      extras: bowl.extras,
      economy: bowl.economy,
      fiveHauls: bowl.fiveHauls,
      threeHauls: bowl.threeHauls,
      hattricks: bowl.hatTricks,
    },
    fielding: careerFielding(id, fieldBalls),
    dismissals: careerDismissals(id, batBalls),
    matchesWon,
    potm: awards.filter((a) => a.potm === id).length,
    fighter: awards.filter((a) => a.fighter === id).length,
    rivals: {
      nemesis: named(rivals.nemesis),
      favouriteBowler: named(rivals.favouriteBowler),
      bunny: named(rivals.bunny),
      toughestBatter: named(rivals.toughestBatter),
    },
  };
}

/** Their matches, newest first. */
export function playerMatches(history: History, id: string): PlayerMatches[] {
  // A player on both teams gets one row per side: batting from that side's
  // innings, bowling from the other, and that side's result.
  return history.matches
    .filter((m) => onRoster(m, id))
    .flatMap((m) => {
      const shared = sharedPlayerIds(m.setup.teams).includes(id);
      const sides: (0 | 1 | null)[] = shared ? [0, 1] : [null];
      const winner = m.result?.winner;
      return sides.map((side) => {
        const batBalls = side === null ? m.balls : m.balls.filter((b) => b.innings === side);
        const bowlBalls = side === null ? m.balls : m.balls.filter((b) => b.innings !== side);
        const bat = battingLine(batBalls, id);
        const bowl = bowlingLine(bowlBalls, id);
        const bowled = bowlBalls.filter((b) => b.bowlerId === id);
        const decided = m.hasEnded && (winner === 0 || winner === 1);
        return {
          id: m.id,
          name: m.name,
          createdAt: m.createdAt,
          ...(side !== null && { team: m.setup.teams[side].name }),
          winInfo: m.hasEnded && m.result ? m.result.text : "Not ended yet",
          // undefined = no result yet (or a tie), so it isn't counted as a loss.
          hasPlayerWon: decided
            ? side === null
              ? m.setup.teams[winner].playerIds.includes(id)
              : winner === side
            : undefined,
          batScore: {
            runs: bat.runs,
            totalBalls: bat.balls,
            wickets: Number(bat.isOut),
            runRate: bat.balls ? (bat.runs / bat.balls) * 6 : 0,
            extras: 0,
            isNotout: !bat.isOut,
          },
          bowlScore: {
            runs: bowl.runs,
            totalBalls: bowl.balls,
            wickets: bowl.wickets,
            runRate: bowl.economy,
            extras: inningsTotals(bowled).extras.total,
          },
        };
      });
    });
}

/** Partners, phases, and batting first against chasing. */
export function insightsOf(history: History, id: string): PlayerInsightsResponse {
  const { partners, ...rest } = playerInsights(
    id,
    history.matches
      .filter((m) => onRoster(m, id))
      .map((m) => {
        const w = m.hasEnded ? m.result?.winner : null;
        return { ...m, winner: w === 0 || w === 1 ? w : null };
      }),
  );
  return {
    ...rest,
    partners: partners.map((p) => ({ ...p, name: history.players.get(p.id) ?? "Unknown" })),
  };
}
