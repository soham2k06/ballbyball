// Batsman-vs-bowler head-to-heads.

import { isRetirement } from "./rules";
import { rivalryLine } from "./stats";
import type { Ball } from "./types";

type PairBall = Pick<Ball, "batsmanId" | "bowlerId" | "runs" | "extra" | "wicket"> & {
  matchId?: string | null;
};

export interface Rivalry {
  batsmanId: string;
  bowlerId: string;
  batsman: string;
  bowler: string;
  runs: number;
  balls: number;
  wickets: number;
  dots: number;
  boundaries: number;
  strikeRate: number;
  weight: number;
  matches: number;
  dominance: [number, number];
  recentBalls: Pick<Ball, "runs" | "extra" | "wicket">[];
}

/** Batsman vs bowler "who's on top" split, in percent. */
export function dominance(r: ReturnType<typeof rivalryLine>): [number, number] {
  let batsmanPoints = r.runs + r.boundaries * 2;
  if (r.balls > 12) {
    const sr = r.strikeRate;
    let p = 0;
    if (sr > 200) p = 8;
    else if (sr >= 170) p = 6;
    else if (sr >= 150) p = 4;
    else if (sr >= 130) p = 2;
    else if (sr >= 100) p = 0;
    else if (sr >= 70) p = -4;
    else p = -8;
    batsmanPoints += p * (r.balls / 3);
  }
  const bowlerPoints = r.wickets * 30 + r.dots;
  const total = batsmanPoints + bowlerPoints;
  if (total <= 0) return [50, 50];
  const clamp = (x: number) => Math.round(Math.min(100, Math.max(0, x)));
  return [clamp((batsmanPoints / total) * 100), clamp((bowlerPoints / total) * 100)];
}

/**
 * Groups balls into batsman-bowler pairs. `recentBalls` keeps the input order,
 * so pass balls most-recent-first if that's how they should be shown.
 */
export function buildRivalries(balls: PairBall[], nameOf: (id: string) => string): Rivalry[] {
  const pairs = new Map<string, PairBall[]>();
  for (const b of balls) {
    if (isRetirement(b)) continue;
    const key = `${b.batsmanId}-${b.bowlerId}`;
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key)!.push(b);
  }
  return Array.from(pairs.values())
    .map((list) => {
      const line = rivalryLine(list);
      return {
        batsmanId: list[0].batsmanId,
        bowlerId: list[0].bowlerId,
        batsman: nameOf(list[0].batsmanId),
        bowler: nameOf(list[0].bowlerId),
        ...line,
        weight: line.wickets * 15 + line.runs + line.boundaries * 2 + line.dots / 2,
        matches: new Set(list.map((b) => b.matchId).filter(Boolean)).size,
        dominance: dominance(line),
        recentBalls: list.map(({ runs, extra, wicket }) => ({ runs, extra, wicket })),
      };
    })
    .filter((r) => r.balls > 0 || r.runs > 0 || r.wickets > 0)
    .sort((a, b) => b.weight - a.weight);
}

// ------------------------------------------------------------ pair totals

/** Head-to-head totals for one batter/bowler pair. */
export interface PairHistory {
  batsmanId: string;
  bowlerId: string;
  runs: number;
  balls: number;
  wickets: number;
  dots: number;
  boundaries: number;
}

export const pairKey = (batsmanId: string, bowlerId: string) => `${batsmanId}:${bowlerId}`;

/** Groups balls into per-pair totals. */
export function pairTotals(balls: PairBall[]): PairHistory[] {
  const pairs = new Map<string, PairBall[]>();
  for (const b of balls) {
    if (isRetirement(b)) continue;
    const key = pairKey(b.batsmanId, b.bowlerId);
    if (!pairs.has(key)) pairs.set(key, []);
    pairs.get(key)!.push(b);
  }
  return Array.from(pairs.values()).map((list) => {
    const { runs, balls, wickets, dots, boundaries } = rivalryLine(list);
    return { batsmanId: list[0].batsmanId, bowlerId: list[0].bowlerId, runs, balls, wickets, dots, boundaries };
  });
}

/** `history` (other matches) plus the balls of the match in progress. */
export function withMatch(history: PairHistory[], matchBalls: PairBall[]): PairHistory[] {
  const merged = new Map(history.map((h) => [pairKey(h.batsmanId, h.bowlerId), { ...h }]));
  for (const p of pairTotals(matchBalls)) {
    const key = pairKey(p.batsmanId, p.bowlerId);
    const h = merged.get(key);
    if (!h) merged.set(key, p);
    else
      for (const k of ["runs", "balls", "wickets", "dots", "boundaries"] as const) h[k] += p[k];
  }
  return Array.from(merged.values());
}

const strikeRate = (h: Pick<PairHistory, "runs" | "balls">) => (h.balls ? (h.runs / h.balls) * 100 : 0);
const pairDominance = (h: PairHistory) => dominance({ ...h, strikeRate: strikeRate(h) });
const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

export type MatchupTone = "bowler" | "batter";

/**
 * Most telling head-to-head between a bowler and the batters at the crease, for the
 * bowler picker. Only notable records; null otherwise.
 */
export function matchupNote(
  bowlerId: string,
  batterIds: string[],
  pairs: PairHistory[],
  nameOf: (id: string) => string,
): { text: string; tone: MatchupTone } | null {
  const notes = batterIds
    .map((id) => pairs.find((p) => p.batsmanId === id && p.bowlerId === bowlerId))
    .filter((p): p is PairHistory => !!p)
    .flatMap((p) => {
      const out: { text: string; tone: MatchupTone; score: number }[] = [];
      if (p.wickets >= 2)
        out.push({ text: `Has dismissed ${nameOf(p.batsmanId)} ${times(p.wickets)}`, tone: "bowler", score: p.wickets * 15 });
      if (p.runs >= 25 && strikeRate(p) >= 140)
        out.push({
          text: `${nameOf(p.batsmanId)} has taken ${p.runs} off ${p.balls} balls`,
          tone: "batter",
          score: p.runs,
        });
      return out;
    });
  if (!notes.length) return null;
  const best = notes.reduce((a, b) => (b.score > a.score ? b : a));
  return { text: best.text, tone: best.tone };
}

export interface KeyBattle extends PairHistory {
  batsman: string;
  bowler: string;
  strikeRate: number;
  dominance: [number, number];
  headline: string;
}

/** The most one-sided, most-played batter vs bowler match-ups between two squads. */
export function keyBattles(
  batterIds: string[],
  bowlerIds: string[],
  pairs: PairHistory[],
  nameOf: (id: string) => string,
  limit = 3,
): KeyBattle[] {
  const bat = new Set(batterIds);
  const bowl = new Set(bowlerIds);
  return pairs
    .filter((p) => bat.has(p.batsmanId) && bowl.has(p.bowlerId) && p.balls >= 6)
    .map((p) => {
      const dom = pairDominance(p);
      const batsman = nameOf(p.batsmanId);
      const bowler = nameOf(p.bowlerId);
      const sr = strikeRate(p);
      const headline =
        dom[1] >= 60
          ? p.wickets
            ? `${bowler} has dismissed ${batsman} ${times(p.wickets)}`
            : `${bowler} keeps ${batsman} from scoring`
          : dom[0] >= 60
            ? `${batsman} scores easily off ${bowler}`
            : "Evenly matched";
      // Lots of history and a clear winner make the best story.
      const weight = (p.wickets * 15 + p.runs + p.boundaries * 2) * (0.5 + Math.abs(dom[0] - dom[1]) / 100);
      return { ...p, batsman, bowler, strikeRate: sr, dominance: dom, headline, weight };
    })
    .sort((a, b) => b.weight - a.weight)
    .slice(0, limit)
    .map(({ weight: _weight, ...battle }) => battle);
}

export interface PlayerRivals {
  /** Bowler who has dismissed this batter most often. */
  nemesis: { id: string; wickets: number; runs: number; balls: number } | null;
  /** Bowler this batter has scored most off. */
  favouriteBowler: { id: string; runs: number; balls: number } | null;
  /** Batter this bowler has dismissed most often. */
  bunny: { id: string; wickets: number; runs: number; balls: number } | null;
  /** Batter who has scored most off this bowler. */
  toughestBatter: { id: string; runs: number; balls: number } | null;
}

/** Career rivalry highlights. `batting`: balls faced by the player; `bowling`: balls they bowled. */
export function playerRivals(playerId: string, batting: PairBall[], bowling: PairBall[]): PlayerRivals {
  const faced = pairTotals(batting.filter((b) => b.batsmanId === playerId && b.bowlerId !== playerId));
  const bowled = pairTotals(bowling.filter((b) => b.bowlerId === playerId && b.batsmanId !== playerId));
  // Most wickets (fewest runs breaks ties); most runs (fewest balls breaks ties).
  const byWickets = (a: PairHistory, b: PairHistory) => b.wickets - a.wickets || a.runs - b.runs;
  const byRuns = (a: PairHistory, b: PairHistory) => b.runs - a.runs || a.balls - b.balls;
  const top = (xs: PairHistory[], cmp: typeof byRuns, ok: (p: PairHistory) => boolean) =>
    [...xs].sort(cmp).find(ok) ?? null;

  const nemesis = top(faced, byWickets, (p) => p.wickets >= 2);
  const fav = top(faced, byRuns, (p) => p.runs >= 15);
  const bunny = top(bowled, byWickets, (p) => p.wickets >= 2);
  const tough = top(bowled, byRuns, (p) => p.runs >= 15);
  return {
    nemesis: nemesis && { id: nemesis.bowlerId, wickets: nemesis.wickets, runs: nemesis.runs, balls: nemesis.balls },
    favouriteBowler: fav && { id: fav.bowlerId, runs: fav.runs, balls: fav.balls },
    bunny: bunny && { id: bunny.batsmanId, wickets: bunny.wickets, runs: bunny.runs, balls: bunny.balls },
    toughestBatter: tough && { id: tough.batsmanId, runs: tough.runs, balls: tough.balls },
  };
}
