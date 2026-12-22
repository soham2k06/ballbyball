// Multi-match (career / records) aggregations for a single player.

import { battingLine, bowlingLine, fieldingLine, hatTricks, round } from "./stats";
import type { Ball, WicketKind } from "./types";

export type RecordBall = Pick<
  Ball,
  "seq" | "innings" | "batsmanId" | "bowlerId" | "runs" | "extra" | "wicket"
> & { matchId: string };

export function groupBy<T>(xs: T[], key: (x: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of xs) {
    const k = key(x);
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(x);
  }
  return m;
}

const byMatchInnings = (b: RecordBall) => `${b.matchId}:${b.innings}`;

/**
 * `balls`: every ball the player faced or was dismissed on (batsmanId === id
 * or wicket.playerOutId === id), across matches.
 */
export function careerBatting(playerId: string, balls: RecordBall[]) {
  const innings = Array.from(groupBy(balls, byMatchInnings).values())
    .map((inn) => battingLine(inn, playerId))
    .filter((l) => l.balls > 0 || l.isOut || l.runs > 0);

  let highest = { runs: 0, balls: 0, isNotout: false };
  let ducks = 0;
  let twenties = 0;
  let thirties = 0;
  let fifties = 0;
  let centuries = 0;
  for (const l of innings) {
    if (l.balls > 0 && l.runs === 0 && l.isOut) ducks++;
    if (l.runs >= 20 && l.runs < 30) twenties++;
    if (l.runs >= 30 && l.runs < 50) thirties++;
    if (l.runs >= 50 && l.runs < 100) fifties++;
    if (l.runs >= 100) centuries++;
    // Same score off fewer balls is the better innings.
    if (l.runs > highest.runs || (l.runs === highest.runs && l.runs > 0 && l.balls < highest.balls))
      highest = { runs: l.runs, balls: l.balls, isNotout: !l.isOut };
  }

  const all = battingLine(balls, playerId);
  const outs = innings.filter((l) => l.isOut).length;
  const boundaryRuns = all.fours * 4 + all.sixes * 6;
  return {
    runs: all.runs,
    balls: all.balls,
    outs,
    innings: innings.length,
    notOuts: innings.length - outs,
    fours: all.fours,
    sixes: all.sixes,
    dots: all.dots,
    singles: all.singles,
    strikeRate: all.balls ? (all.runs / all.balls) * 100 : 0,
    average: outs ? all.runs / outs : all.runs ? Infinity : 0,
    boundaryRate: all.runs ? (boundaryRuns / all.runs) * 100 : 0,
    highest,
    ducks,
    twenties,
    thirties,
    fifties,
    centuries,
  };
}

/** `balls`: every ball bowled by the player, across matches. */
export function careerBowling(playerId: string, balls: RecordBall[]) {
  const spells = Array.from(groupBy(balls, byMatchInnings).values()).map((inn) =>
    bowlingLine(inn, playerId),
  );
  // Haul / best-figure stats are per innings: a player on both teams bowls in
  // both, and those are two spells for two sides, not one haul.
  const matchFigures = Array.from(groupBy(balls, byMatchInnings).values()).map((m) => ({
    ...bowlingLine(m, playerId),
    hatTricks: hatTricks([...m].sort((a, b) => a.seq - b.seq)),
  }));

  const total = {
    balls: spells.reduce((a, s) => a + s.balls, 0),
    runs: spells.reduce((a, s) => a + s.runs, 0),
    wickets: spells.reduce((a, s) => a + s.wickets, 0),
    maidens: spells.reduce((a, s) => a + s.maidens, 0),
    dots: spells.reduce((a, s) => a + s.dots, 0),
    extras: spells.reduce((a, s) => a + s.extras, 0),
  };
  const best = [...matchFigures]
    .filter((f) => f.balls > 0 || f.wickets > 0)
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];

  return {
    ...total,
    economy: total.balls ? round((total.runs / total.balls) * 6) : 0,
    strikeRate: total.wickets ? total.balls / total.wickets : 0,
    bestSpell: best ? { wickets: best.wickets, runs: best.runs, balls: best.balls } : undefined,
    threeHauls: matchFigures.filter((f) => f.wickets === 3).length,
    fourHauls: matchFigures.filter((f) => f.wickets === 4).length,
    fiveHauls: matchFigures.filter((f) => f.wickets >= 5).length,
    hatTricks: matchFigures.reduce((a, f) => a + f.hatTricks, 0),
  };
}

export const careerFielding = (playerId: string, balls: RecordBall[]) =>
  fieldingLine(balls, playerId);

/** Did the player bat in this set of balls (faced a ball or was dismissed)? */
export const hasBatted = (playerId: string, balls: Pick<Ball, "batsmanId" | "wicket">[]) =>
  balls.some(
    (b) =>
      (b.batsmanId === playerId && b.wicket?.kind !== "RETIRED_HURT") ||
      (!!b.wicket && b.wicket.kind !== "RETIRED_HURT" && b.wicket.playerOutId === playerId),
  );

/** How the player got out, by kind (retirements aren't dismissals). `balls` as for careerBatting. */
export function careerDismissals(playerId: string, balls: RecordBall[]) {
  const out: Partial<Record<WicketKind, number>> = {};
  for (const b of balls)
    if (b.wicket && b.wicket.playerOutId === playerId && b.wicket.kind !== "RETIRED_HURT")
      out[b.wicket.kind] = (out[b.wicket.kind] ?? 0) + 1;
  return out;
}

/** Best economy qualifying: at least this many legal balls bowled... */
export const BEST_ECONOMY_MIN_BALLS = 24;
/** ...and at least this share of the balls bowled by the busiest bowler. */
export const BEST_ECONOMY_SHARE = 0.25;

/** Legal balls a bowler needs for the best-economy ranking: whole overs, so it reads as "min 8 overs". */
export const economyMinBalls = (bowlers: { balls: number }[]) =>
  Math.max(BEST_ECONOMY_MIN_BALLS, Math.round((Math.max(0, ...bowlers.map((b) => b.balls)) * BEST_ECONOMY_SHARE) / 6) * 6);

/** Bowlers who have bowled enough balls, lowest career economy first; ties go to the one who bowled more. */
export function economyRanking<T extends { runs: number; balls: number }>(bowlers: T[]): T[] {
  const min = economyMinBalls(bowlers);
  const econ = (b: T) => b.runs / b.balls;
  return bowlers.filter((b) => b.balls >= min).sort((a, b) => econ(a) - econ(b) || b.balls - a.balls);
}

/** Lowest career economy among bowlers who have bowled enough balls, or null if nobody qualifies. */
export const bestEconomy = <T extends { runs: number; balls: number }>(bowlers: T[]): T | null =>
  economyRanking(bowlers)[0] ?? null;

/** Super striker qualifying: at least this many balls faced... */
export const SUPER_STRIKER_MIN_BALLS = 20;
/** ...and at least this share of the balls faced by the busiest batter. */
export const SUPER_STRIKER_SHARE = 0.25;

/** Balls a batter needs to have faced for the super striker ranking, to the nearest 5 so it reads as "min 35 balls". */
export const strikerMinBalls = (batters: { balls: number }[]) =>
  Math.max(SUPER_STRIKER_MIN_BALLS, Math.round((Math.max(0, ...batters.map((b) => b.balls)) * SUPER_STRIKER_SHARE) / 5) * 5);

/** Batters who have faced enough balls, best career strike rate first; ties go to the one who faced more. */
export function strikerRanking<T extends { runs: number; balls: number }>(batters: T[]): T[] {
  const min = strikerMinBalls(batters);
  const sr = (b: T) => b.runs / b.balls;
  return batters.filter((b) => b.balls >= min && b.runs > 0).sort((a, b) => sr(b) - sr(a) || b.balls - a.balls);
}

/** Best career strike rate among batters who have faced enough balls, or null if nobody qualifies. */
export const superStriker = <T extends { runs: number; balls: number }>(batters: T[]): T | null =>
  strikerRanking(batters)[0] ?? null;
