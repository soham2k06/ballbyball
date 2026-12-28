// Deeper numbers for one innings: side-by-side team totals, phases of play, and
// how each player got their runs or bowled. All derived from the ball log.

import type { RecordBall } from "./career";
import {
  batsmanRuns,
  isFacedByBatsman,
  isFour,
  isLegal,
  isRetirement,
  isSix,
  isTeamWicket,
  teamRuns,
} from "./rules";
import {
  battingLine,
  bowlingLine,
  inningsTotals,
  partnerships,
  runRate,
  splitOvers,
  sum,
} from "./stats";
import type { Ball } from "./types";

const percent = (part: number, whole: number) =>
  whole ? Math.round((part / whole) * 100) : 0;

/** One side's innings in numbers, for comparing the two teams. */
export function teamStats(balls: Ball[]) {
  const { extras, legalBalls, runRate: rate } = inningsTotals(balls);
  const dots = balls.filter((b) => isLegal(b) && teamRuns(b) === 0).length;
  const stands = partnerships(balls);
  const overs = splitOvers(balls).map((o) => sum(o, teamRuns));
  return {
    runRate: rate,
    fours: balls.filter(isFour).length,
    sixes: balls.filter(isSix).length,
    dots,
    dotPercent: percent(dots, legalBalls),
    extras: extras.total,
    bestPartnership: Math.max(0, ...stands.map((s) => s.runs)),
    bestOver: Math.max(0, ...overs),
  };
}

export interface Phase {
  name: "Opening" | "Middle" | "Final";
  /** 1-based overs, both included. */
  from: number;
  to: number;
}

/**
 * Splits an innings the way a T20 is read (6 / 10 / 4 overs), scaled to its
 * length. Under three overs there's nothing to split.
 */
export function matchPhases(overs: number): Phase[] {
  if (overs < 3) return [];
  const opening = Math.max(1, Math.round(overs * 0.3));
  const final = Math.max(1, Math.round(overs * 0.2));
  return [
    { name: "Opening", from: 1, to: opening },
    { name: "Middle", from: opening + 1, to: overs - final },
    { name: "Final", from: overs - final + 1, to: overs },
  ];
}

/** Score within a phase of one innings, or null if it never got that far. */
export function phaseScore(
  balls: Ball[],
  { from, to }: Pick<Phase, "from" | "to">,
) {
  const played = splitOvers(balls)
    .slice(from - 1, to)
    .flat();
  if (!played.some((b) => !isRetirement(b))) return null;
  const runs = sum(played, teamRuns);
  return {
    runs,
    wickets: played.filter(isTeamWicket).length,
    runRate: runRate(runs, played.filter(isLegal).length),
  };
}

/** How a batter scored in one innings. Dots are balls faced without a run off the bat. */
export function battingDetail<T extends Omit<RecordBall, "matchId">>(
  balls: T[],
  playerId: string,
) {
  const line = battingLine(balls, playerId);
  const faced = balls.filter(
    (b) => b.batsmanId === playerId && isFacedByBatsman(b),
  );
  const scoring = faced.map(batsmanRuns).filter((r) => r > 0);
  const boundaryRuns = line.fours * 4 + line.sixes * 6;
  return {
    runs: line.runs,
    balls: line.balls,
    isOut: line.isOut,
    dotPercent: percent(faced.length - scoring.length, faced.length),
    /** Share of the runs that came in fours and sixes. */
    boundaryPercent: percent(boundaryRuns, line.runs),
    ones: scoring.filter((r) => r === 1).length,
    twos: scoring.filter((r) => r === 2).length,
    threes: scoring.filter((r) => r === 3).length,
    fours: line.fours,
    sixes: line.sixes,
  };
}

/** A bowler's innings beyond the usual figures. */
export function bowlingDetail(balls: Ball[], playerId: string) {
  const line = bowlingLine(balls, playerId);
  const bowled = balls.filter((b) => b.bowlerId === playerId);
  return {
    ...line,
    dotPercent: percent(line.dots, line.balls),
    fours: bowled.filter(isFour).length,
    sixes: bowled.filter(isSix).length,
  };
}
