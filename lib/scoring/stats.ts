// Aggregations over lists of balls. All functions are pure.

import {
  batsmanRuns,
  bowlerRuns,
  extraRuns,
  fielderOf,
  isBowlerDot,
  isBowlerWicket,
  isBatsmanDot,
  isFacedByBatsman,
  isFour,
  isLegal,
  isRetirement,
  isSix,
  isTeamWicket,
  teamRuns,
} from "./rules";
import type { Ball, Wicket } from "./types";

type B = Pick<Ball, "runs" | "extra" | "wicket">;
type BP = B & Pick<Ball, "batsmanId" | "bowlerId">;

export const round = (n: number, places = 2) => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

export const sum = <T>(xs: T[], fn: (x: T) => number) =>
  xs.reduce((acc, x) => acc + fn(x), 0);

/** "4.3" style; `show6` renders the last ball of an over as "3.6" instead of "4". */
export function oversStr(legalBalls: number, show6 = false) {
  if (show6 && legalBalls > 0 && legalBalls % 6 === 0)
    return `${legalBalls / 6 - 1}.6`;
  const rem = legalBalls % 6;
  return `${Math.floor(legalBalls / 6)}${rem ? `.${rem}` : ""}`;
}

export const runRate = (runs: number, legalBalls: number) =>
  legalBalls ? round((runs / legalBalls) * 6) : 0;

export function inningsTotals<T extends B>(balls: T[]) {
  const runs = sum(balls, teamRuns);
  const legalBalls = balls.filter(isLegal).length;
  const wickets = balls.filter(isTeamWicket).length;
  const extras = {
    wides: sum(balls.filter((b) => b.extra === "WIDE"), extraRuns),
    noBalls: sum(balls.filter((b) => b.extra === "NO_BALL"), extraRuns),
    byes: sum(balls.filter((b) => b.extra === "BYE"), extraRuns),
    total: sum(balls, extraRuns),
  };
  return { runs, wickets, legalBalls, extras, runRate: runRate(runs, legalBalls) };
}

/** Splits an innings into overs of 6 legal balls. A trailing partial over is included. */
export function splitOvers<T extends B>(balls: T[]): T[][] {
  const overs: T[][] = [];
  let cur: T[] = [];
  let legal = 0;
  for (const b of balls) {
    cur.push(b);
    if (isLegal(b) && ++legal === 6) {
      overs.push(cur);
      cur = [];
      legal = 0;
    }
  }
  if (cur.length) overs.push(cur);
  return overs;
}

/** Balls of the over in progress (empty right after an over is completed). */
export function currentOver<T extends B>(balls: T[]): T[] {
  const overs = splitOvers(balls);
  const last = overs[overs.length - 1];
  if (!last) return [];
  return last.filter(isLegal).length === 6 ? [] : last;
}

export interface Dismissal {
  wicket: Wicket;
  bowlerId: string;
  fielderId: string | null;
}

/** `balls` should be the balls of one innings (or one match) for correct "out" status. */
export function battingLine<T extends BP>(balls: T[], playerId: string) {
  const faced = balls.filter((b) => b.batsmanId === playerId);
  const runs = sum(faced, batsmanRuns);
  const ballsFaced = faced.filter(isFacedByBatsman).length;
  const outBall = balls.find(
    (b) => isTeamWicket(b) && b.wicket!.playerOutId === playerId,
  );
  const dismissal: Dismissal | null = outBall
    ? {
        wicket: outBall.wicket!,
        bowlerId: outBall.bowlerId,
        fielderId: fielderOf(outBall),
      }
    : null;
  return {
    runs,
    balls: ballsFaced,
    fours: faced.filter(isFour).length,
    sixes: faced.filter(isSix).length,
    dots: faced.filter(isBatsmanDot).length,
    singles: faced.filter((b) => batsmanRuns(b) === 1).length,
    isOut: !!dismissal,
    dismissal,
    strikeRate: ballsFaced ? round((runs / ballsFaced) * 100, 1) : 0,
  };
}

/** Maidens: complete overs bowled entirely by this bowler conceding nothing to them. */
export function maidens<T extends BP>(inningsBalls: T[], bowlerId: string) {
  return splitOvers(inningsBalls).filter(
    (over) =>
      over.filter(isLegal).length === 6 &&
      over.every((b) => b.bowlerId === bowlerId || isRetirement(b)) &&
      sum(over, bowlerRuns) === 0,
  ).length;
}

/** `inningsBalls`: all balls of the innings, needed for maiden detection. */
export function bowlingLine<T extends BP>(inningsBalls: T[], bowlerId: string) {
  const bowled = inningsBalls.filter(
    (b) => b.bowlerId === bowlerId && !isRetirement(b),
  );
  const legalBalls = bowled.filter(isLegal).length;
  const runs = sum(bowled, bowlerRuns);
  return {
    balls: legalBalls,
    runs,
    wickets: bowled.filter(isBowlerWicket).length,
    maidens: maidens(inningsBalls, bowlerId),
    dots: bowled.filter(isBowlerDot).length,
    wides: bowled.filter((b) => b.extra === "WIDE").length,
    noBalls: bowled.filter((b) => b.extra === "NO_BALL").length,
    extras: sum(
      bowled.filter((b) => b.extra === "WIDE" || b.extra === "NO_BALL"),
      extraRuns,
    ),
    economy: runRate(runs, legalBalls),
  };
}

export function fieldingLine<T extends Pick<Ball, "wicket" | "bowlerId">>(
  balls: T[],
  playerId: string,
) {
  let catches = 0;
  let runOuts = 0;
  let stumpings = 0;
  for (const b of balls) {
    if (!b.wicket || fielderOf(b) !== playerId) continue;
    if (b.wicket.kind === "CAUGHT" || b.wicket.kind === "CAUGHT_AND_BOWLED")
      catches++;
    else if (b.wicket.kind === "RUN_OUT") runOuts++;
    else if (b.wicket.kind === "STUMPED") stumpings++;
  }
  return { catches, runOuts, stumpings };
}

export function fallOfWickets<T extends B & Pick<Ball, "wicket">>(
  inningsBalls: T[],
) {
  const result: { score: number; legalBalls: number; playerOutId: string; wicketNo: number }[] = [];
  let score = 0;
  let legal = 0;
  for (const b of inningsBalls) {
    score += teamRuns(b);
    if (isLegal(b)) legal++;
    if (isTeamWicket(b))
      result.push({
        score,
        legalBalls: legal,
        playerOutId: b.wicket!.playerOutId,
        wicketNo: result.length + 1,
      });
  }
  return result;
}

/**
 * Hat-tricks: three consecutive bowler's wickets in the bowler's deliveries of one match.
 * Wides/no-balls without a wicket don't break the sequence; anything else does.
 */
export function hatTricks<T extends B>(bowlerBallsInMatch: T[]) {
  let count = 0;
  let streak = 0;
  for (const b of bowlerBallsInMatch) {
    if (isRetirement(b)) continue;
    if (isBowlerWicket(b)) {
      if (++streak === 3) {
        count++;
        streak = 0;
      }
    } else if (isLegal(b) || b.wicket) streak = 0;
  }
  return count;
}

/** Runs scored per batsman-bowler pair, used for rivalries. */
export function rivalryLine<T extends BP>(pairBalls: T[]) {
  const deliveries = pairBalls.filter((b) => !isRetirement(b));
  const runs = sum(deliveries, batsmanRuns);
  const balls = deliveries.filter(isFacedByBatsman).length;
  return {
    runs,
    balls,
    wickets: deliveries.filter(isBowlerWicket).length,
    dots: deliveries.filter(isBatsmanDot).length,
    boundaries: deliveries.filter((b) => isFour(b) || isSix(b)).length,
    strikeRate: balls ? (runs / balls) * 100 : 0,
  };
}

export type Partnership = {
  /** The wicket this stand was for: 1 = opening stand. */
  wicketNo: number;
  /** Each batter's share, in the order they came in. */
  batters: { id: string; runs: number; balls: number }[];
  runs: number;
  /** Legal balls. */
  balls: number;
  extras: number;
  /** Still going: no wicket or retirement has ended it. */
  unbroken: boolean;
};

/**
 * Partnerships of one innings. A stand ends on any wicket or retirement; runs on
 * that ball still count towards it. Legacy balls without a non-striker add each
 * batter to the stand when they first face.
 */
export function partnerships<T extends B & Pick<Ball, "batsmanId" | "nonStrikerId">>(
  inningsBalls: T[],
) {
  const result: Partnership[] = [];
  let cur: Partnership | null = null;
  let wickets = 0;
  const arrived = new Map<string, number>();

  for (const b of inningsBalls) {
    const ids = [b.batsmanId, b.nonStrikerId].filter((id): id is string => !!id);
    for (const id of ids) if (!arrived.has(id)) arrived.set(id, arrived.size);
    const fresh = cur ? ids.filter((id) => !cur!.batters.some((x) => x.id === id)) : ids;
    if (!cur || cur.batters.length + fresh.length > 2) {
      cur = { wicketNo: wickets + 1, batters: [], runs: 0, balls: 0, extras: 0, unbroken: true };
      result.push(cur);
      cur.batters.push(...ids.map((id) => ({ id, runs: 0, balls: 0 })));
    } else cur.batters.push(...fresh.map((id) => ({ id, runs: 0, balls: 0 })));

    const striker = cur.batters.find((x) => x.id === b.batsmanId)!;
    striker.runs += batsmanRuns(b);
    if (isFacedByBatsman(b)) striker.balls++;
    cur.runs += teamRuns(b);
    cur.extras += extraRuns(b);
    if (isLegal(b)) cur.balls++;

    if (b.wicket) {
      cur.unbroken = false;
      if (isTeamWicket(b)) wickets++;
      cur = null;
    }
  }
  for (const p of result) p.batters.sort((a, b) => arrived.get(a.id)! - arrived.get(b.id)!);
  // A stand that was only a retirement entry never faced a ball.
  return result.filter((p) => p.balls || p.runs || p.batters.some((x) => x.balls));
}
