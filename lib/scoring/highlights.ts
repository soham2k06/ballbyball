// Match-level records across many matches: team totals, chases, stands, fastest
// innings, the hall of shame, streaks and player chemistry. Pure; the records
// route feeds it replayed matches.

import type { MatchResult, MatchState } from "./engine";
import { hasBatted } from "./career";
import { batsmanRuns, bowlerRuns, isFacedByBatsman, isRetirement } from "./rules";
import { sharedPlayerIds } from "./shared";
import { battingLine, bowlingLine, partnerships, splitOvers, sum } from "./stats";
import type { Ball, MatchSetup } from "./types";

/** Entries per leaderboard on the highlights tab. */
export const HIGHLIGHT_TOP = 3;
/** Entries per leaderboard in a "view all" list. */
export const HIGHLIGHT_MAX = 100;
/** Runs in an innings that keep a scoring streak going. */
export const STREAK_SCORE = 20;
/** Shortest streak worth listing. */
export const MIN_STREAK = 2;
/** Win rate (%) a pair needs to be on the winning-pairs board. */
export const MIN_PAIR_WIN_RATE = 50;
/** Loss rate (%) a pair needs to be on the losing-pairs board in the hall of shame. */
export const MIN_PAIR_LOSS_RATE = 50;
/** Matches together on the same side before a pair's win rate is listed... */
export const MIN_PAIR_MATCHES = 5;
/** ...and at least this share of the matches the most-capped pair played together. */
export const PAIR_MATCHES_SHARE = 0.5;

/** Matches together a pair needs for the winning- and losing-pairs boards, from how often the busiest pair played. */
export const pairMinMatches = (played: number[]) =>
  Math.max(MIN_PAIR_MATCHES, Math.round(Math.max(0, ...played) * PAIR_MATCHES_SHARE));
export const FAST_MARKS = [30, 50] as const;

export interface HighlightMatch {
  id: string;
  name: string;
  createdAt: Date | string;
  hasEnded: boolean;
  setup: MatchSetup;
  state: MatchState;
  result: MatchResult | null;
}

export interface MatchRef {
  matchId: string;
  matchName: string;
  /** ISO date of the match. */
  date: string;
}

export interface TeamTotal extends MatchRef {
  team: string;
  runs: number;
  wickets: number;
  /** Legal balls. */
  balls: number;
  /** Chases only: the runs that were needed. */
  target?: number;
}

export interface ScoreRecord extends MatchRef {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  isNotout: boolean;
  fours: number;
  sixes: number;
}

export interface StandRecord extends MatchRef {
  /** Two batters, or one when batting alone (`solo`). */
  batters: { id: string; name: string; runs: number; balls: number }[];
  runs: number;
  balls: number;
  unbroken: boolean;
  solo: boolean;
}

export interface FastestRecord extends MatchRef {
  playerId: string;
  name: string;
  /** Balls faced to reach the mark. */
  balls: number;
  /** How the innings finished. */
  finalRuns: number;
  finalBalls: number;
  isNotout: boolean;
}

export interface OverRecord extends MatchRef {
  playerId: string;
  name: string;
  /** Runs charged to the bowler (byes excluded). */
  runs: number;
  /** Ball-by-ball, for the "6 6 4 Wd 6 6" strip. */
  balls: Pick<Ball, "runs" | "extra" | "wicket">[];
}

export interface SpellRecord extends MatchRef {
  playerId: string;
  name: string;
  runs: number;
  balls: number;
  wickets: number;
  dots: number;
  maidens: number;
}

export interface PlayerCount {
  playerId: string;
  name: string;
  count: number;
  /** What the count is out of (innings batted, balls bowled). */
  of: number;
}

export interface StreakRecord {
  playerId: string;
  name: string;
  length: number;
  /** Still going as of the player's latest match. */
  current: boolean;
  from: string;
  to: string;
}

/** A pair's stands added up; `solo` is one batter's stands on their own, ranked alongside the pairs. */
export interface BattingPair {
  ids: string[];
  names: string[];
  runs: number;
  /** Legal balls across the stands. */
  balls: number;
  /** Each batter's own runs across the stands, in `ids` order (extras make up the rest). */
  split: { runs: number }[];
  stands: number;
  best: number;
  solo: boolean;
}

export interface WinningPair {
  ids: [string, string];
  names: [string, string];
  played: number;
  won: number;
  /** Ties are neither won nor lost. */
  lost: number;
  winRate: number;
  lossRate: number;
}

export interface Highlights {
  /** Matches the highlights cover. */
  matches: number;
  highestTotals: TeamTotal[];
  lowestTotals: TeamTotal[];
  /** Ranked by the target chased, not the runs scored (a chase can overshoot with a boundary). */
  highestChases: TeamTotal[];
  /** Best individual innings. */
  highestScores: ScoreRecord[];
  /** Best figures in an innings: most wickets, then fewest runs. */
  bestSpells: SpellRecord[];
  partnerships: StandRecord[];
  fastest30: FastestRecord[];
  fastest50: FastestRecord[];
  shame: {
    ducks: PlayerCount[];
    goldenDucks: PlayerCount[];
    wides: PlayerCount[];
    expensiveOvers: OverRecord[];
    expensiveSpells: SpellRecord[];
    /** Pairs who lose most often on the same side, with the same matches bar as the winning board. */
    losingPairs: WinningPair[];
  };
  streaks: {
    wins: StreakRecord[];
    scores: StreakRecord[];
    wickets: StreakRecord[];
  };
  chemistry: {
    batting: BattingPair[];
    winning: WinningPair[];
    /** Matches together a pair needs to be on the winning (and losing) board. */
    minWinningMatches: number;
  };
  batFirst: {
    /** Finished matches with a result (ties included). */
    decided: number;
    batFirstWins: number;
    chaseWins: number;
    ties: number;
  };
}

const top = <T>(xs: T[], cmp: (a: T, b: T) => number, n: number) => [...xs].sort(cmp).slice(0, n);

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Balls faced by `playerId` until their innings reached `mark`, or null if it never did. */
export function ballsToReach(inningsBalls: Ball[], playerId: string, mark: number) {
  let runs = 0;
  let faced = 0;
  for (const b of inningsBalls) {
    if (b.batsmanId !== playerId) continue;
    runs += batsmanRuns(b);
    if (isFacedByBatsman(b)) faced++;
    if (runs >= mark) return faced;
  }
  return null;
}

/** The bowler who delivered most of an over. */
function overBowler(over: Ball[]) {
  const counts = new Map<string, number>();
  for (const b of over) if (!isRetirement(b)) counts.set(b.bowlerId, (counts.get(b.bowlerId) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * Every streak of `true` (at least MIN_STREAK long) in each player's chronological results,
 * so one player can hold several places. Ties put the one still going first, then the latest.
 */
function streaks(
  seqs: Map<string, { ok: boolean; date: string }[]>,
  nameOf: (id: string) => string,
  n: number,
): StreakRecord[] {
  const out: StreakRecord[] = [];
  for (const [playerId, seq] of seqs) {
    let start = -1;
    // One past the end closes a streak that runs to the latest match.
    for (let i = 0; i <= seq.length; i++) {
      if (i < seq.length && seq[i].ok) {
        if (start < 0) start = i;
        continue;
      }
      if (start >= 0 && i - start >= MIN_STREAK)
        out.push({
          playerId,
          name: nameOf(playerId),
          length: i - start,
          current: i === seq.length,
          from: seq[start].date,
          to: seq[i - 1].date,
        });
      start = -1;
    }
  }
  return top(
    out,
    (a, b) => b.length - a.length || Number(b.current) - Number(a.current) || b.to.localeCompare(a.to),
    n,
  );
}

/** `limit`: entries per leaderboard. */
export function buildHighlights(
  matches: HighlightMatch[],
  nameOf: (id: string) => string,
  limit = HIGHLIGHT_TOP,
): Highlights {
  const chrono = [...matches].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));

  const totals: TeamTotal[] = [];
  const lows: TeamTotal[] = [];
  const chases: TeamTotal[] = [];
  const stands: StandRecord[] = [];
  const scores: ScoreRecord[] = [];
  const fastest: Record<(typeof FAST_MARKS)[number], FastestRecord[]> = { 30: [], 50: [] };
  const overs: OverRecord[] = [];
  const spells: SpellRecord[] = [];
  const ducks = new Map<string, PlayerCount>();
  const golden = new Map<string, PlayerCount>();
  const wides = new Map<string, PlayerCount>();
  const winSeq = new Map<string, { ok: boolean; date: string }[]>();
  const scoreSeq = new Map<string, { ok: boolean; date: string }[]>();
  const wicketSeq = new Map<string, { ok: boolean; date: string }[]>();
  const batPairs = new Map<string, BattingPair>();
  const winPairs = new Map<string, WinningPair>();
  const batFirst = { decided: 0, batFirstWins: 0, chaseWins: 0, ties: 0 };

  const count = (m: Map<string, PlayerCount>, id: string, add: number, of: number) => {
    const c = m.get(id) ?? { playerId: id, name: nameOf(id), count: 0, of: 0 };
    c.count += add;
    c.of += of;
    m.set(id, c);
  };
  const push = <T>(m: Map<string, T[]>, id: string, x: T) => {
    if (!m.has(id)) m.set(id, []);
    m.get(id)!.push(x);
  };

  for (const m of chrono) {
    const ref: MatchRef = { matchId: m.id, matchName: m.name, date: new Date(m.createdAt).toISOString() };
    const shared = new Set(sharedPlayerIds(m.setup.teams));

    for (const inn of m.state.innings) {
      // In-progress innings would skew totals and streaks, so only finished ones count.
      if (!inn.balls.length || !(inn.isComplete || m.hasEnded)) continue;
      const balls = inn.balls;
      const total: TeamTotal = { ...ref, team: inn.battingTeam.name, runs: inn.runs, wickets: inn.wickets, balls: inn.legalBalls };
      totals.push(total);
      if (inn.endReason === "TARGET") chases.push({ ...total, target: m.state.target ?? undefined });
      // Lowest totals only count innings that really ended, not ones cut short when a match was called off.
      else if (inn.endReason === "OVERS" || inn.endReason === "ALL_OUT") lows.push(total);

      for (const p of partnerships(balls)) {
        // One batter on their own: the last one left, in a match that lets them bat alone.
        // (Legacy balls without a non-striker can also give a one-batter stand, so the setting decides.)
        const solo = p.batters.length === 1 && m.setup.allowSinglePlayer;
        if (p.batters.length !== 2 && !solo) continue;
        stands.push({
          ...ref,
          batters: p.batters.map((x) => ({ ...x, name: nameOf(x.id) })),
          runs: p.runs,
          balls: p.balls,
          unbroken: p.unbroken,
          solo,
        });
        const ids = p.batters.map((x) => x.id).sort();
        const key = ids.join("|");
        const pair = batPairs.get(key) ?? { ids, names: ids.map(nameOf), runs: 0, balls: 0, split: ids.map(() => ({ runs: 0 })), stands: 0, best: 0, solo };
        pair.runs += p.runs;
        pair.balls += p.balls;
        for (const x of p.batters) pair.split[ids.indexOf(x.id)].runs += x.runs;
        pair.stands++;
        pair.best = Math.max(pair.best, p.runs);
        batPairs.set(key, pair);
      }

      for (const id of inn.battingTeam.playerIds) {
        if (!hasBatted(id, balls)) continue;
        const line = battingLine(balls, id);
        push(scoreSeq, id, { ok: line.runs >= STREAK_SCORE, date: ref.date });
        if (line.runs > 0)
          scores.push({
            ...ref,
            playerId: id,
            name: nameOf(id),
            runs: line.runs,
            balls: line.balls,
            isNotout: !line.isOut,
            fours: line.fours,
            sixes: line.sixes,
          });
        count(ducks, id, Number(line.balls > 0 && line.runs === 0 && line.isOut), 1);
        count(golden, id, Number(line.balls === 1 && line.runs === 0 && line.isOut), 1);
        for (const mark of FAST_MARKS) {
          const at = ballsToReach(balls, id, mark);
          if (at !== null)
            fastest[mark].push({
              ...ref,
              playerId: id,
              name: nameOf(id),
              balls: at,
              finalRuns: line.runs,
              finalBalls: line.balls,
              isNotout: !line.isOut,
            });
        }
      }

      for (const id of inn.bowlingTeam.playerIds) {
        const line = bowlingLine(balls, id);
        if (!line.balls && !line.wides && !line.noBalls) continue;
        push(wicketSeq, id, { ok: line.wickets > 0, date: ref.date });
        count(wides, id, line.wides, line.balls);
        spells.push({
          ...ref,
          playerId: id,
          name: nameOf(id),
          runs: line.runs,
          balls: line.balls,
          wickets: line.wickets,
          dots: line.dots,
          maidens: line.maidens,
        });
      }

      for (const over of splitOvers(balls)) {
        const bowler = overBowler(over);
        if (!bowler) continue;
        const delivered = over.filter((b) => !isRetirement(b));
        overs.push({
          ...ref,
          playerId: bowler,
          name: nameOf(bowler),
          runs: sum(delivered, bowlerRuns),
          balls: delivered.map(({ runs, extra, wicket }) => ({ runs, extra: extra ?? null, wicket: wicket ?? null })),
        });
      }
    }

    // Results: only finished matches.
    const winner = m.hasEnded ? m.result?.winner : undefined;
    if (winner === undefined) continue;
    batFirst.decided++;
    if (winner === 0) batFirst.batFirstWins++;
    else if (winner === 1) batFirst.chaseWins++;
    else batFirst.ties++;

    m.setup.teams.forEach((team, side) => {
      for (const id of team.playerIds)
        // Someone on both sides won and lost the same match: it neither extends nor breaks a streak.
        if (!shared.has(id)) push(winSeq, id, { ok: winner === side, date: ref.date });
      const ids = team.playerIds;
      for (let i = 0; i < ids.length; i++)
        for (let j = i + 1; j < ids.length; j++) {
          const key = pairKey(ids[i], ids[j]);
          const sorted: [string, string] = ids[i] < ids[j] ? [ids[i], ids[j]] : [ids[j], ids[i]];
          const pair = winPairs.get(key) ?? { ids: sorted, names: [nameOf(sorted[0]), nameOf(sorted[1])], played: 0, won: 0, lost: 0, winRate: 0, lossRate: 0 };
          pair.played++;
          if (winner === side) pair.won++;
          else if (winner !== -1) pair.lost++;
          winPairs.set(key, pair);
        }
    });
  }

  const byDate = (a: MatchRef, b: MatchRef) => a.date.localeCompare(b.date);
  const rank = <T>(xs: T[], cmp: (a: T, b: T) => number) => top(xs, cmp, limit);
  const minWinningMatches = pairMinMatches([...winPairs.values()].map((p) => p.played));
  const regularPairs = [...winPairs.values()]
    .filter((p) => p.played >= minWinningMatches)
    .map((p) => ({ ...p, winRate: (p.won / p.played) * 100, lossRate: (p.lost / p.played) * 100 }));
  const counts = (m: Map<string, PlayerCount>) =>
    rank([...m.values()].filter((c) => c.count > 0), (a, b) => b.count - a.count || a.of - b.of);

  return {
    matches: matches.length,
    highestTotals: rank(totals, (a, b) => b.runs - a.runs || a.balls - b.balls || byDate(a, b)),
    lowestTotals: rank(lows, (a, b) => a.runs - b.runs || b.balls - a.balls || byDate(a, b)),
    highestChases: rank(
      chases,
      (a, b) => (b.target ?? b.runs) - (a.target ?? a.runs) || a.balls - b.balls || a.wickets - b.wickets || byDate(a, b),
    ),
    highestScores: rank(scores, (a, b) => b.runs - a.runs || a.balls - b.balls || byDate(a, b)),
    bestSpells: rank(
      spells.filter((s) => s.wickets > 0),
      (a, b) => b.wickets - a.wickets || a.runs - b.runs || a.balls - b.balls || byDate(a, b),
    ),
    partnerships: rank(stands, (a, b) => b.runs - a.runs || a.balls - b.balls || byDate(a, b)),
    fastest30: rank(fastest[30], (a, b) => a.balls - b.balls || b.finalRuns - a.finalRuns || byDate(a, b)),
    fastest50: rank(fastest[50], (a, b) => a.balls - b.balls || b.finalRuns - a.finalRuns || byDate(a, b)),
    shame: {
      ducks: counts(ducks),
      goldenDucks: counts(golden),
      wides: counts(wides),
      expensiveOvers: rank(
        overs.filter((o) => o.runs > 0),
        (a, b) => b.runs - a.runs || a.balls.length - b.balls.length || byDate(a, b),
      ),
      expensiveSpells: rank(
        spells.filter((s) => s.runs > 0),
        (a, b) => b.runs - a.runs || a.wickets - b.wickets || a.balls - b.balls,
      ),
      losingPairs: rank(
        regularPairs.filter((p) => p.lossRate >= MIN_PAIR_LOSS_RATE),
        (a, b) => b.lossRate - a.lossRate || b.played - a.played,
      ),
    },
    streaks: {
      wins: streaks(winSeq, nameOf, limit),
      scores: streaks(scoreSeq, nameOf, limit),
      wickets: streaks(wicketSeq, nameOf, limit),
    },
    chemistry: {
      batting: rank([...batPairs.values()], (a, b) => b.runs - a.runs || b.best - a.best),
      winning: rank(
        regularPairs.filter((p) => p.winRate >= MIN_PAIR_WIN_RATE),
        (a, b) => b.winRate - a.winRate || b.played - a.played,
      ),
      minWinningMatches,
    },
    batFirst,
  };
}
