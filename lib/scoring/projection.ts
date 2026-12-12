// Live innings context: projected first-innings totals and where the first
// innings stood at the same point of the chase.

import { isLegal, isTeamWicket, teamRuns } from "./rules";
import type { Ball } from "./types";

type Totals = { runs: number; legalBalls: number; maxBalls: number };

/** Legal balls before a projection means anything. */
export const MIN_PROJECTION_BALLS = 6;

export interface Projection {
  /** Runs per over the projection assumes. */
  rate: number;
  runs: number;
  /** The current run rate (the others are "what if" rates). */
  current: boolean;
}

/**
 * Final totals at the current run rate and at two higher whole rates
 * (e.g. CRR 8.4 → also 10 and 12 an over). Null before the first over or once done.
 */
export function projectedScores({ runs, legalBalls, maxBalls }: Totals): Projection[] | null {
  if (legalBalls < MIN_PROJECTION_BALLS || legalBalls >= maxBalls) return null;
  const left = maxBalls - legalBalls;
  const crr = (runs / legalBalls) * 6;
  const at = (rate: number) => Math.round(runs + (rate * left) / 6);
  const base = Math.floor(crr);
  return [
    { rate: crr, runs: at(crr), current: true },
    { rate: base + 2, runs: at(base + 2), current: false },
    { rate: base + 4, runs: at(base + 4), current: false },
  ];
}

/**
 * The first innings' score after `legalBalls` legal balls (extras bowled after
 * that ball excluded), or null if it never got that far or nothing's been bowled.
 */
export function scoreAtStage(firstInnings: Pick<Ball, "runs" | "extra" | "wicket">[], legalBalls: number) {
  if (legalBalls <= 0) return null;
  let runs = 0;
  let wickets = 0;
  let legal = 0;
  for (const b of firstInnings) {
    runs += teamRuns(b);
    if (isTeamWicket(b)) wickets++;
    if (isLegal(b) && ++legal === legalBalls) return { runs, wickets };
  }
  return null;
}
