// All-time records the scorer announces live: the sixes record, the highest
// individual score, the best bowling figures and the most expensive over, plus
// each player's own personal bests.
// Bests come from the saved records with the live match left out, then the live
// match's own balls are checked on top, so each record is announced as it falls.

import { groupBy, type RecordBall } from "./career";
import type { Milestone } from "./milestones";
import { bowlerRuns, isBowlerWicket, isRetirement, isSix } from "./rules";
import { battingLine, bowlingLine, splitOvers, sum } from "./stats";
import type { Ball } from "./types";

/** A record must be at least this big before beating it is news. */
export const MIN_RECORD = { sixes: 5, score: 10, overRuns: 12, wickets: 2 };
/** "n sixes away from the record" is announced within this many. */
export const SIXES_TEASE_WITHIN = 3;
/** A personal best must beat at least this (so a first few low scores aren't news). */
export const MIN_PERSONAL = { score: 10, wickets: 2 };

interface Holder {
  playerId: string;
}

export interface AllTimeBests {
  /** Career sixes per player. */
  sixes: Map<string, number>;
  highestScore: (Holder & { runs: number }) | null;
  bestFigures: (Holder & { wickets: number; runs: number }) | null;
  expensiveOver: (Holder & { runs: number }) | null;
  /** Each player's highest score, for players who have batted. */
  playerScore: Map<string, number>;
  /** Each player's best figures, for players who have taken a wicket. */
  playerFigures: Map<string, { wickets: number; runs: number }>;
}

interface RecordLike {
  id: string;
  batBalls: RecordBall[];
  bowlBalls: RecordBall[];
}

const better = (a: { wickets: number; runs: number }, b: { wickets: number; runs: number } | null) =>
  !b || a.wickets > b.wickets || (a.wickets === b.wickets && a.runs < b.runs);

/**
 * A bowler's overs from their own balls in one innings: runs of consecutive
 * `seq`s are a spell of whole overs (a bowler can bowl back-to-back overs when
 * they're the only one).
 */
function bowlerOvers(balls: RecordBall[]) {
  const sorted = [...balls].sort((a, b) => a.seq - b.seq);
  const spells: RecordBall[][] = [];
  for (const b of sorted) {
    const last = spells.at(-1);
    if (last && b.seq === last[last.length - 1].seq + 1) last.push(b);
    else spells.push([b]);
  }
  return spells.flatMap((s) => splitOvers(s));
}

/** Bests across `records`, leaving out `excludeMatchId` (the match being scored). */
export function allTimeBests(records: RecordLike[], excludeMatchId?: string): AllTimeBests {
  const bests: AllTimeBests = {
    sixes: new Map(),
    highestScore: null,
    bestFigures: null,
    expensiveOver: null,
    playerScore: new Map(),
    playerFigures: new Map(),
  };
  const byInnings = (b: RecordBall) => `${b.matchId}:${b.innings}`;
  for (const r of records) {
    const bat = r.batBalls.filter((b) => b.matchId !== excludeMatchId);
    const bowl = r.bowlBalls.filter((b) => b.matchId !== excludeMatchId);
    const sixes = bat.filter((b) => b.batsmanId === r.id && isSix(b)).length;
    if (sixes) bests.sixes.set(r.id, sixes);

    for (const inn of groupBy(bat, byInnings).values()) {
      const { runs } = battingLine(inn, r.id);
      if (runs > (bests.highestScore?.runs ?? 0)) bests.highestScore = { playerId: r.id, runs };
      bests.playerScore.set(r.id, Math.max(runs, bests.playerScore.get(r.id) ?? 0));
    }
    for (const inn of groupBy(bowl, byInnings).values()) {
      const line = bowlingLine(inn, r.id);
      if (line.wickets > 0 && better(line, bests.bestFigures))
        bests.bestFigures = { playerId: r.id, wickets: line.wickets, runs: line.runs };
      if (line.wickets > 0 && better(line, bests.playerFigures.get(r.id) ?? null))
        bests.playerFigures.set(r.id, { wickets: line.wickets, runs: line.runs });
      for (const over of bowlerOvers(inn)) {
        const runs = sum(over, bowlerRuns);
        if (runs > (bests.expensiveOver?.runs ?? 0)) bests.expensiveOver = { playerId: r.id, runs };
      }
    }
  }
  return bests;
}

const sixesHit = (balls: Ball[], id: string) => balls.filter((b) => b.batsmanId === id && isSix(b)).length;

/**
 * All-time records the last ball of `matchBalls` (the live match, both innings) set or
 * approached. Each fires once, on the ball that crosses the old best. `period` says which matches
 * `bests` covers ("this month"); with null, only personal bests are news.
 */
export function allTimeMilestones(
  bests: AllTimeBests,
  matchBalls: Ball[],
  nameOf: (id: string) => string,
  period: string | null = "ever",
): Milestone[] {
  const b = matchBalls.at(-1);
  if (!b || isRetirement(b)) return [];
  const out: Milestone[] = [];
  const innBalls = matchBalls.filter((x) => x.innings === b.innings);
  const prevInn = innBalls.slice(0, -1);
  const otherInn = matchBalls.filter((x) => x.innings !== b.innings);
  const batter = nameOf(b.batsmanId);
  const bowler = nameOf(b.bowlerId);
  const oldBest = (holder: string, who: string, what: string) =>
    holder === who ? `their own ${what}` : `${nameOf(holder)}'s ${what}`;

  // Sixes record: career sixes including this match, for the hitter and everyone else.
  if (isSix(b)) {
    const career = (id: string) => (bests.sixes.get(id) ?? 0) + sixesHit(matchBalls, id);
    const mine = career(b.batsmanId);
    const others = new Set([...bests.sixes.keys(), ...matchBalls.map((x) => x.batsmanId)]);
    others.delete(b.batsmanId);
    let leader: { id: string; n: number } | null = null;
    for (const id of others) {
      const n = career(id);
      if (!leader || n > leader.n) leader = { id, n };
    }
    if (leader && leader.n >= MIN_RECORD.sixes) {
      const name = nameOf(leader.id);
      if (mine - 1 <= leader.n && mine > leader.n)
        out.push({
          kind: "sixes-record",
          priority: 88,
          emoji: "🚀",
          title: `${batter} has hit the most sixes ${period}!`,
          description: `${mine} sixes in total. ${name} had ${leader.n}`,
          tone: "celebrate",
        });
      else if (mine === leader.n)
        out.push({
          kind: "sixes-record-level",
          priority: 60,
          emoji: "🚀",
          title: `${batter} has tied the sixes record`,
          description: `${batter} and ${name} both have ${mine} sixes`,
          tone: "tease",
        });
      else if (mine < leader.n && leader.n - mine <= SIXES_TEASE_WITHIN) {
        const gap = leader.n - mine;
        out.push({
          kind: "sixes-record-near",
          priority: 35,
          emoji: "🎯",
          title: `${batter} needs ${gap} more six${gap === 1 ? "" : "es"} for the record`,
          description: `${batter} has ${mine}, ${name} has ${leader.n}`,
          tone: "tease",
        });
      }
    }
  }

  // Highest individual score: the best before this ball, from history and this match's other innings.
  {
    const id = b.batsmanId;
    const after = battingLine(innBalls, id).runs;
    const before = battingLine(prevInn, id).runs;
    let best = bests.highestScore;
    const batters = new Set(matchBalls.flatMap((x) => [x.batsmanId, x.wicket?.playerOutId ?? x.batsmanId]));
    // A shared player's innings for the other side counts as a separate innings.
    for (const other of batters)
      for (const balls of other === id ? [otherInn] : [innBalls, otherInn]) {
        const { runs } = battingLine(balls, other);
        if (runs > (best?.runs ?? 0)) best = { playerId: other, runs };
      }
    if (best && best.runs >= MIN_RECORD.score && before <= best.runs && after > best.runs)
      out.push({
        kind: "record-score",
        priority: 92,
        emoji: "👑",
        title: `Highest score ${period}!`,
        description: `${batter} is on ${after}, beating ${oldBest(best.playerId, id, String(best.runs))}`,
        tone: "celebrate",
      });
  }

  // Best bowling figures, checked on wicket balls.
  if (isBowlerWicket(b)) {
    const id = b.bowlerId;
    const now = bowlingLine(innBalls, id);
    const was = bowlingLine(prevInn, id);
    let best = bests.bestFigures;
    const bowlers = new Set(matchBalls.map((x) => x.bowlerId));
    for (const other of bowlers)
      for (const balls of other === id ? [otherInn] : [innBalls, otherInn]) {
        const line = bowlingLine(balls, other);
        if (line.wickets > 0 && better(line, best)) best = { playerId: other, wickets: line.wickets, runs: line.runs };
      }
    if (best && best.wickets >= MIN_RECORD.wickets && better(now, best) && !better(was, best))
      out.push({
        kind: "record-figures",
        priority: 90,
        emoji: "🎯",
        title: `Best bowling figures ${period}!`,
        description: `${bowler} has ${now.runs}/${now.wickets}, beating ${oldBest(best.playerId, id, `${best.runs}/${best.wickets}`)}`,
        tone: "celebrate",
      });
  }

  // Most expensive over: this over against every other over, saved or in this match.
  {
    const overs = [...splitOvers(otherInn), ...splitOvers(innBalls)];
    const current = splitOvers(innBalls).at(-1)!;
    let best = bests.expensiveOver;
    for (const over of overs) {
      if (over === overs[overs.length - 1]) continue;
      const runs = sum(over, bowlerRuns);
      const who = over.find((x) => !isRetirement(x))?.bowlerId;
      if (who && runs > (best?.runs ?? 0)) best = { playerId: who, runs };
    }
    const after = sum(current, bowlerRuns);
    const before = after - bowlerRuns(b);
    if (best && best.runs >= MIN_RECORD.overRuns && before <= best.runs && after > best.runs)
      out.push({
        kind: "record-over",
        priority: 80,
        emoji: "💸",
        title: `Most expensive over ${period}!`,
        description: `${bowler} has conceded ${after} runs this over. Old record: ${best.runs}`,
        tone: "tease",
      });
  }

  if (!period) out.length = 0;

  // Personal bests, unless the same ball already set the all-time record.
  {
    const id = b.batsmanId;
    const saved = bests.playerScore.get(id);
    if (saved !== undefined && !out.some((m) => m.kind === "record-score")) {
      // Their innings for the other side in this match (shared players) counts too.
      const prior = Math.max(saved, battingLine(otherInn, id).runs);
      const after = battingLine(innBalls, id).runs;
      const before = battingLine(prevInn, id).runs;
      if (prior >= MIN_PERSONAL.score && before <= prior && after > prior)
        out.push({
          kind: "personal-score",
          priority: 72,
          emoji: "⭐",
          title: `New personal best for ${batter}!`,
          description: `${after}*, beating the old best of ${prior}`,
          tone: "celebrate",
        });
    }
  }
  if (isBowlerWicket(b) && !out.some((m) => m.kind === "record-figures")) {
    const id = b.bowlerId;
    let prior = bests.playerFigures.get(id) ?? null;
    const other = bowlingLine(otherInn, id);
    if (prior && other.wickets > 0 && better(other, prior)) prior = { wickets: other.wickets, runs: other.runs };
    const now = bowlingLine(innBalls, id);
    const was = bowlingLine(prevInn, id);
    if (prior && now.wickets >= MIN_PERSONAL.wickets && better(now, prior) && !better(was, prior))
      out.push({
        kind: "personal-figures",
        priority: 72,
        emoji: "⭐",
        title: `Best bowling figures for ${bowler}!`,
        description: `${now.runs}/${now.wickets}, beating the old best of ${prior.runs}/${prior.wickets}`,
        tone: "celebrate",
      });
  }

  return out.sort((x, y) => y.priority - x.priority);
}
