// What a player's profile shows beyond their career totals: where they
// rank, who they do well and badly against, and how they've been going lately.

import { groupBy, type RecordBall } from "./career";
import { isBowlerWicket, isFour, isSix } from "./rules";
import { rivalryLine, round, sum } from "./stats";
import type { WicketKind } from "./types";

/**
 * Place among everyone who has any (1 = most); equal totals share a place.
 * Null for someone with none, since last of the pack isn't worth a mention.
 */
export function rankBy<T extends { id: string }>(
  players: T[],
  playerId: string,
  total: (player: T) => number,
): { place: number; of: number } | null {
  const totals = players
    .map((p) => ({ id: p.id, n: total(p) }))
    .filter((t) => t.n > 0);
  const mine = totals.find((t) => t.id === playerId);
  if (!mine) return null;
  return {
    place: totals.filter((t) => t.n > mine.n).length + 1,
    of: totals.length,
  };
}

/** Totals over a few innings, to set against a career. Average is null while never out. */
export function battingForm(
  innings: { runs: number; balls: number; out: boolean }[],
) {
  const runs = sum(innings, (i) => i.runs);
  const balls = sum(innings, (i) => i.balls);
  const outs = innings.filter((i) => i.out).length;
  return {
    runs,
    average: outs ? round(runs / outs) : null,
    strikeRate: balls ? round((runs / balls) * 100) : 0,
  };
}

/** How a bowler gets their wickets, by kind. `balls`: every ball they bowled. */
export function wicketKinds(balls: RecordBall[]) {
  const out: Partial<Record<WicketKind, number>> = {};
  for (const b of balls)
    if (isBowlerWicket(b)) out[b.wicket!.kind] = (out[b.wicket!.kind] ?? 0) + 1;
  return out;
}

export const boundariesConceded = (balls: RecordBall[]) => ({
  fours: balls.filter(isFour).length,
  sixes: balls.filter(isSix).length,
});

export type RivalLine = { id: string } & ReturnType<typeof rivalryLine>;

/**
 * Head-to-head totals with everyone they've faced or bowled to.
 * `batBalls` / `bowlBalls`: as in the records.
 */
export function rivalLines(
  playerId: string,
  batBalls: RecordBall[],
  bowlBalls: RecordBall[],
) {
  const lines = (
    balls: RecordBall[],
    rival: (b: RecordBall) => string,
  ): RivalLine[] =>
    [...groupBy(balls, rival)]
      // Someone on both teams can end up bowling to themselves.
      .filter(([id]) => id !== playerId)
      .map(([id, pair]) => ({ id, ...rivalryLine(pair) }));
  return {
    // Being run out at the other end isn't a battle with that bowler.
    bowlers: lines(
      batBalls.filter((b) => b.batsmanId === playerId),
      (b) => b.bowlerId,
    ),
    batters: lines(bowlBalls, (b) => b.batsmanId),
  };
}

export interface MonthTotals {
  /** e.g. "2026-03". */
  month: string;
  innings: number;
  runs: number;
  balls: number;
  outs: number;
  spells: number;
  wickets: number;
  conceded: number;
  bowled: number;
}

interface MonthMatch {
  createdAt: Date | string;
  /** Null when they didn't bat or bowl. */
  bat: { runs: number; balls: number; out: boolean } | null;
  bowl: { runs: number; balls: number; wickets: number } | null;
}

const monthKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;

/** Totals per calendar month, oldest first, up to the last `limit`. Months off are kept, so time reads evenly. */
export function monthlyTotals(
  matches: MonthMatch[],
  limit = 12,
): MonthTotals[] {
  const played = matches
    .filter((m) => m.bat || m.bowl)
    .map((m) => ({ ...m, date: new Date(m.createdAt) }));
  if (!played.length) return [];
  const times = played.map((m) => m.date.getTime());
  const end = new Date(Math.max(...times));
  const start = new Date(Math.min(...times));
  const months: MonthTotals[] = [];
  for (let i = 0; i < limit; i++) {
    const d = new Date(end.getFullYear(), end.getMonth() - i, 1);
    if (monthKey(d) < monthKey(start)) break;
    const mine = played.filter((m) => monthKey(m.date) === monthKey(d));
    const bat = mine.flatMap((m) => m.bat ?? []);
    const bowl = mine.flatMap((m) => m.bowl ?? []);
    months.unshift({
      month: monthKey(d),
      innings: bat.length,
      runs: sum(bat, (b) => b.runs),
      balls: sum(bat, (b) => b.balls),
      outs: bat.filter((b) => b.out).length,
      spells: bowl.length,
      wickets: sum(bowl, (b) => b.wickets),
      conceded: sum(bowl, (b) => b.runs),
      bowled: sum(bowl, (b) => b.balls),
    });
  }
  return months;
}
