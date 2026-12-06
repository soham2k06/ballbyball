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
