// In-match milestone detection for live toasts. Everything here looks only at
// the ball just scored, so each milestone fires exactly once as it is crossed.

import type { InningsState } from "./engine";
import { pairKey, type PairHistory } from "./rivalry";
import {
  bowlerRuns,
  extraRuns,
  isBowlerWicket,
  isFacedByBatsman,
  isFour,
  isLegal,
  isRetirement,
  isSix,
  isTeamWicket,
  teamRuns,
} from "./rules";
import { battingLine, fallOfWickets, inningsTotals, splitOvers, sum } from "./stats";
import type { Ball } from "./types";

type BallLike = Pick<Ball, "runs" | "extra" | "wicket">;

export const BATTER_MILESTONES = [30, 50, 100];
export const PARTNERSHIP_MILESTONES = [50, 100];
/** Team score toasts at every multiple of this. */
export const TEAM_MILESTONE_STEP = 50;
/** Wides in one over that earn the bowler a tease. */
export const WIDE_TEASES = [5, 10];
/** "n wickets for at most this many runs" counts as a collapse. */
export const COLLAPSE_MAX_RUNS = 10;
export const COLLAPSE_MIN_WICKETS = 3;
/** Scoring bursts: `runs` brought up within at most `balls` legal balls. */
export const BLITZ = [
  { runs: 18, balls: 6 },
  { runs: 30, balls: 12 },
  { runs: 40, balls: 18 },
  { runs: 50, balls: 24 },
];
/** Dry spells: at most `runs` off the last `balls` legal balls. */
export const DROUGHT = [
  { balls: 12, runs: 5 },
  { balls: 18, runs: 8 },
  { balls: 24, runs: 12 },
];
/** Previous dismissals of the same batter before "gets him again" is worth a mention. */
export const RIVALRY_MIN_DISMISSALS = 2;

export type MilestoneTone = "celebrate" | "wicket" | "tease" | "info";

export interface Milestone {
  kind: string;
  /** Higher wins the headline when one ball triggers several. */
  priority: number;
  emoji: string;
  title: string;
  description?: string;
  tone: MilestoneTone;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
};

/** Highest threshold in `marks` crossed going from `before` to `after`. */
function crossed(before: number, after: number, marks: number[]) {
  return [...marks].reverse().find((m) => before < m && after >= m) ?? null;
}

/** Runs of the stand in progress after `balls` (resets on any wicket, including retirements). */
function standRuns(balls: Ball[]) {
  let runs = 0;
  for (const b of balls) {
    runs += teamRuns(b);
    if (b.wicket) runs = 0;
  }
  return runs;
}

/** Team runs off the last `legal` legal balls (with any extras among them), or null if too early. */
function windowRuns(balls: BallLike[], legal: number) {
  let runs = 0;
  let n = 0;
  for (let i = balls.length - 1; i >= 0; i--) {
    runs += teamRuns(balls[i]);
    if (isLegal(balls[i]) && ++n === legal) return runs;
  }
  return null;
}

interface Spell {
  /** Which rule qualified; a higher rank is a bigger spell. */
  rank: number;
  balls: number;
  runs: number;
}

/** Longest drought window that `balls` currently ends in. */
function droughtSpell(balls: BallLike[]): Spell | null {
  let best: Spell | null = null;
  DROUGHT.forEach((rule, rank) => {
    const r = windowRuns(balls, rule.balls);
    if (r !== null && r <= rule.runs) best = { rank, balls: rule.balls, runs: r };
  });
  return best;
}

/**
 * Biggest blitz `balls` currently ends in: the highest runs mark reached quickly enough,
 * counting back the fewest legal balls it took to get there.
 */
function blitzSpell(balls: BallLike[]): Spell | null {
  let best: Spell | null = null;
  let runs = 0;
  let legal = 0;
  let rank = 0;
  for (let i = balls.length - 1; i >= 0 && rank < BLITZ.length; i--) {
    runs += teamRuns(balls[i]);
    if (isLegal(balls[i])) legal++;
    while (rank < BLITZ.length && legal > BLITZ[rank].balls) rank++;
    // Marks this window brought up in time (the loop above skipped any it ran out of balls for).
    while (rank < BLITZ.length && runs >= BLITZ[rank].runs) best = { rank: rank++, balls: legal, runs };
  }
  return best;
}

/**
 * A spell worth announcing on the last ball: only if no spell of at least the same rank
 * was already showing in the balls it covers (so a streak announces once, and again only
 * when it grows into a bigger spell).
 */
function newSpell(balls: BallLike[], spell: (balls: BallLike[]) => Spell | null) {
  const last = balls.at(-1);
  if (!last || !isLegal(last)) return null;
  const now = spell(balls);
  if (!now) return null;
  let legal = 0;
  for (let end = balls.length - 1; end > 0 && legal < now.balls; end--) {
    if (isLegal(balls[end])) legal++;
    const before = spell(balls.slice(0, end));
    if (before && before.rank >= now.rank) return null;
  }
  return now;
}

/** Number of trailing items matching `pred`. */
function trailing<T>(xs: T[], pred: (x: T) => boolean) {
  let n = 0;
  for (let i = xs.length - 1; i >= 0 && pred(xs[i]); i--) n++;
  return n;
}

/**
 * Milestones reached by the last ball of `innings`.
 * `target` is the chase target (2nd innings only); `history` adds rivalry facts.
 */
export function detectMilestones(
  innings: InningsState,
  target: number | null,
  nameOf: (id: string) => string,
  history?: Map<string, PairHistory>,
): Milestone[] {
  const balls = innings.balls;
  const b = balls.at(-1);
  if (!b || isRetirement(b)) return [];
  const prev = balls.slice(0, -1);
  const out: Milestone[] = [];
  const batter = nameOf(b.batsmanId);
  const bowler = nameOf(b.bowlerId);

  // Batter milestones (30 / 50 / 100).
  const lineAfter = battingLine(balls, b.batsmanId);
  const mark = crossed(battingLine(prev, b.batsmanId).runs, lineAfter.runs, BATTER_MILESTONES);
  if (mark !== null)
    out.push({
      kind: `bat-${mark}`,
      priority: mark >= 100 ? 95 : mark >= 50 ? 70 : 40,
      emoji: mark >= 100 ? "💯" : mark >= 50 ? "🏏" : "👏",
      title: mark >= 100 ? `Century for ${batter}!` : `${mark} up for ${batter}`,
      description: `${lineAfter.runs}${lineAfter.isOut ? "" : "*"} off ${plural(lineAfter.balls, "ball")}`,
      tone: "celebrate",
    });

  // Partnership (runs on a wicket ball still count towards the stand that just ended).
  const standBefore = standRuns(prev);
  const stand = crossed(standBefore, standBefore + teamRuns(b), PARTNERSHIP_MILESTONES);
  if (stand !== null && b.nonStrikerId)
    out.push({
      kind: `stand-${stand}`,
      priority: stand >= 100 ? 65 : 45,
      emoji: "🤝",
      title: `${stand} partnership`,
      description: `${batter} & ${nameOf(b.nonStrikerId)}`,
      tone: "celebrate",
    });

  // Consecutive sixes / boundaries off balls faced by the same batter.
  if (isFour(b) || isSix(b)) {
    const faced = balls.filter((x) => x.batsmanId === b.batsmanId && isFacedByBatsman(x));
    const sixes = trailing(faced, isSix);
    const streak = trailing(faced, (x) => isFour(x) || isSix(x));
    if (sixes >= 3)
      out.push({
        kind: "sixes",
        priority: 85,
        emoji: "🚀",
        title: sixes === 3 ? `Hat-trick of sixes!` : `${sixes} sixes in a row!`,
        description: `${batter} keeps hitting ${bowler} for six`,
        tone: "celebrate",
      });
    else if (streak >= 3)
      out.push({
        kind: "boundaries",
        priority: 55,
        emoji: "🔥",
        title: streak === 3 ? `Hat-trick of boundaries!` : `${streak} boundaries in a row!`,
        description: `${batter} keeps hitting ${bowler} for boundaries`,
        tone: "celebrate",
      });
  }

  // Ducks.
  if (b.wicket && isTeamWicket(b)) {
    const outId = b.wicket.playerOutId;
    const line = battingLine(balls, outId);
    if (line.runs === 0 && line.balls === 1 && outId === b.batsmanId && isFacedByBatsman(b))
      out.push({
        kind: "golden-duck",
        priority: 75,
        emoji: "🦆",
        title: `Golden duck!`,
        description: `${nameOf(outId)} gone first ball`,
        tone: "wicket",
      });
    else if (line.runs === 0 && line.balls === 0)
      out.push({
        kind: "diamond-duck",
        priority: 75,
        emoji: "💎",
        title: `Diamond duck!`,
        description: `${nameOf(outId)} out without facing a ball`,
        tone: "wicket",
      });
  }

  // Hat-tricks. Wides / no-balls without a wicket don't break the sequence.
  if (isBowlerWicket(b)) {
    const seq = balls.filter(
      (x) => x.bowlerId === b.bowlerId && !isRetirement(x) && (isLegal(x) || !!x.wicket),
    );
    const streak = trailing(seq, isBowlerWicket);
    if (streak === 2)
      out.push({
        kind: "on-hat-trick",
        priority: 90,
        emoji: "🎯",
        title: `${bowler} is on a hat-trick!`,
        description: "2 wickets in 2 balls",
        tone: "wicket",
      });
    else if (streak >= 3)
      out.push({
        kind: "hat-trick",
        priority: 100,
        emoji: "🎩",
        title: streak === 3 ? `HAT-TRICK for ${bowler}!` : `${streak} in ${streak} for ${bowler}!`,
        tone: "wicket",
      });
  }

  // Rivalry: the same bowler gets the same batter again.
  if (isBowlerWicket(b) && history) {
    const outId = b.wicket!.playerOutId;
    const h = history.get(pairKey(outId, b.bowlerId));
    if (h && h.wickets >= RIVALRY_MIN_DISMISSALS)
      out.push({
        kind: "rivalry-again",
        priority: 60,
        emoji: "😈",
        title: `${bowler} gets ${nameOf(outId)} again`,
        description: `That's the ${ordinal(h.wickets + 1)} time`,
        tone: "wicket",
      });
  }

  out.push(
    ...teamMilestones(balls, {
      teamName: innings.battingTeam.name,
      maxBalls: innings.maxBalls,
      target: innings.index % 2 === 1 ? target : null,
      bowler,
      isComplete: innings.isComplete,
    }),
  );

  return out.sort((a, b) => b.priority - a.priority);
}

/**
 * A head-to-head worth announcing when `batsmanId` is about to face `bowlerId`, or null.
 * `history` must hold every bowler the batter has faced, so "more than anyone" is true.
 */
export function rivalryFact(
  batsmanId: string,
  bowlerId: string,
  history: PairHistory[],
  nameOf: (id: string) => string,
): Milestone | null {
  const vsAll = history.filter((h) => h.batsmanId === batsmanId);
  const h = vsAll.find((x) => x.bowlerId === bowlerId);
  if (!h) return null;
  const batter = nameOf(batsmanId);
  const bowler = nameOf(bowlerId);
  const others = vsAll.filter((x) => x !== h);

  // Bowler is the batter's nemesis: most dismissals, clearly.
  if (h.wickets >= 3 && others.every((x) => x.wickets < h.wickets))
    return {
      kind: "rivalry-nemesis",
      priority: 0,
      emoji: "😈",
      title: `${bowler} vs ${batter}`,
      description: `Has dismissed ${batter} ${h.wickets} times, more than anyone`,
      tone: "info",
    };

  // Batter's favourite bowler to face: most runs off anyone, at a big strike rate.
  const sr = h.balls ? (h.runs / h.balls) * 100 : 0;
  if (h.runs >= 40 && sr >= 140 && others.every((x) => x.runs < h.runs))
    return {
      kind: "rivalry-bunny",
      priority: 0,
      emoji: "😎",
      title: `${batter} vs ${bowler}`,
      description: `${h.runs} runs off ${h.balls} balls (strike rate ${Math.round(sr)}), the most off any bowler`,
      tone: "info",
    };

  // Long-running stalemate the bowler has never won.
  if (h.balls >= 30 && h.wickets === 0)
    return {
      kind: "rivalry-unbeaten",
      priority: 0,
      emoji: "🛡️",
      title: `${batter} vs ${bowler}`,
      description: `${h.balls} balls, ${h.runs} runs, and ${bowler} has never got ${batter} out`,
      tone: "info",
    };

  return null;
}

export interface TeamContext {
  /** Batting side, for titles like "Tigers 50 up"; generic wording when omitted. */
  teamName?: string;
  /** Innings length; omit for open-ended scoring. */
  maxBalls?: number | null;
  /** Chase target, if the batting side is chasing. */
  target?: number | null;
  /** Bowler of the last ball, to tease by name. */
  bowler?: string;
  /** The innings has ended (e.g. all out), so there's no "last over" to come. */
  isComplete?: boolean;
  /**
   * No player details (the instant scorer): adds the team-level versions of the
   * streaks the full scorer tracks per batter and per bowler, and the chase result.
   */
  anonymous?: boolean;
}

/** Milestones reached by the last ball that only need the team's balls, not who bowled or faced them. */
export function teamMilestones(balls: BallLike[], ctx: TeamContext = {}): Milestone[] {
  const b = balls.at(-1);
  if (!b || isRetirement(b)) return [];
  const out: Milestone[] = [];
  const { runs, wickets, legalBalls } = inningsTotals(balls);
  const score = `${ctx.teamName ? `${ctx.teamName} ` : ""}${runs}/${wickets}`;
  const oversText = `${Math.floor(legalBalls / 6)}.${legalBalls % 6} overs`;
  const target = ctx.target ?? null;

  if (ctx.anonymous) {
    // Chase won.
    if (target !== null && runs >= target && runs - teamRuns(b) < target)
      out.push({
        kind: "chase-won",
        priority: 110,
        emoji: "🏆",
        title: "Target reached!",
        description: `${score} in ${oversText}`,
        tone: "celebrate",
      });

    // Chase over: out of balls short of the target.
    const lastLegal = isLegal(b) && ctx.maxBalls != null && legalBalls === ctx.maxBalls;
    if (target !== null && lastLegal && runs < target)
      out.push(
        runs === target - 1
          ? { kind: "chase-tie", priority: 110, emoji: "🤝", title: "It's a tie!", description: score, tone: "info" }
          : {
              kind: "chase-lost",
              priority: 110,
              emoji: "😔",
              title: `Fell short by ${plural(target - 1 - runs, "run")}`,
              description: score,
              tone: "wicket",
            },
      );

    // Consecutive sixes / boundaries off the bat.
    if (isFour(b) || isSix(b)) {
      const faced = balls.filter(isFacedByBatsman);
      const sixes = trailing(faced, isSix);
      const streak = trailing(faced, (x) => isFour(x) || isSix(x));
      if (sixes >= 3)
        out.push({
          kind: "sixes",
          priority: 85,
          emoji: "🚀",
          title: sixes === 3 ? "Hat-trick of sixes!" : `${sixes} sixes in a row!`,
          tone: "celebrate",
        });
      else if (streak >= 3)
        out.push({
          kind: "boundaries",
          priority: 55,
          emoji: "🔥",
          title: streak === 3 ? "Hat-trick of boundaries!" : `${streak} boundaries in a row!`,
          tone: "celebrate",
        });
    }

    // Wickets on consecutive deliveries (wides / no-balls in between don't break it).
    if (isTeamWicket(b)) {
      const seq = balls.filter((x) => !isRetirement(x) && (isLegal(x) || !!x.wicket));
      const streak = trailing(seq, isTeamWicket);
      if (streak >= 3)
        out.push({
          kind: "wicket-streak",
          priority: 100,
          emoji: "🎩",
          title: `${streak} wickets in ${streak} balls!`,
          tone: "wicket",
        });
      else if (streak === 2)
        out.push({
          kind: "two-in-two",
          priority: 90,
          emoji: "🎯",
          title: "2 wickets in 2 balls!",
          description: "One more for a hat-trick",
          tone: "wicket",
        });
    }
  }

  // Collapse: the last n wickets fell for very few runs.
  if (isTeamWicket(b)) {
    const fow = fallOfWickets(balls);
    const k = fow.length;
    let n = 0;
    let collapseRuns = 0;
    for (let m = COLLAPSE_MIN_WICKETS; m <= k; m++) {
      const r = fow[k - 1].score - (m === k ? 0 : fow[k - m - 1].score);
      if (r <= COLLAPSE_MAX_RUNS) {
        n = m;
        collapseRuns = r;
      }
    }
    if (n)
      out.push({
        kind: "collapse",
        priority: 80,
        emoji: "📉",
        title: `Collapse! ${n} wickets for ${plural(collapseRuns, "run")}`,
        description: score,
        tone: "wicket",
      });
  }

  const overs = splitOvers(balls);
  const over = overs.at(-1)!;

  // Wides in one over: tease the bowler.
  if (b.extra === "WIDE") {
    const wides = over.filter((x) => x.extra === "WIDE").length;
    if (WIDE_TEASES.includes(wides))
      out.push({
        kind: `wides-${wides}`,
        priority: 35,
        emoji: wides >= 10 ? "🤡" : "🙈",
        title: `${wides} wides this over!`,
        description: ctx.bowler
          ? wides >= 10
            ? `${ctx.bowler}, the stumps are the other way`
            : `${ctx.bowler} has lost the radar`
          : wides >= 10
            ? "The stumps are the other way"
            : "Someone has lost the radar",
        tone: "tease",
      });
  }

  const overDone = isLegal(b) && over.filter(isLegal).length === 6;

  // Maidens (bowler conceded nothing; byes don't count against them).
  if (overDone && sum(over, bowlerRuns) === 0) {
    const wicketMaiden = over.some(isBowlerWicket);
    out.push({
      kind: wicketMaiden ? "wicket-maiden" : "maiden",
      priority: wicketMaiden ? 50 : 30,
      emoji: wicketMaiden ? "🧱" : "🔒",
      title: wicketMaiden
        ? `Wicket maiden${ctx.bowler ? ` for ${ctx.bowler}` : ""}!`
        : `Maiden over${ctx.bowler ? ` by ${ctx.bowler}` : ""}`,
      description: sum(over, extraRuns) ? "Only byes off it" : undefined,
      tone: "celebrate",
    });
  }

  // Team score (50, 100, 150, ...).
  const teamMark = Math.floor(runs / TEAM_MILESTONE_STEP) * TEAM_MILESTONE_STEP;
  if (teamMark > 0 && runs - teamRuns(b) < teamMark)
    out.push({
      kind: `team-${teamMark}`,
      priority: 60,
      emoji: "📈",
      title: ctx.teamName ? `${ctx.teamName} ${teamMark} up` : `${teamMark} up!`,
      description: `${runs}/${wickets} in ${oversText}`,
      tone: "info",
    });

  // Team scoring bursts and dry spells.
  const blitz = newSpell(balls, blitzSpell);
  if (blitz)
    out.push({
      kind: "blitz",
      priority: 58,
      emoji: "⚡",
      title: ctx.teamName ? `${ctx.teamName} are flying` : "On fire!",
      description: `${blitz.runs} runs off ${plural(blitz.balls, "ball")}`,
      tone: "celebrate",
    });
  const drought = newSpell(balls, droughtSpell);
  if (drought)
    out.push({
      kind: "drought",
      priority: 38,
      emoji: "🥶",
      title: "Scoring has slowed down",
      description: `Only ${plural(drought.runs, "run")} off the last ${drought.balls} balls`,
      tone: "tease",
    });

  // Last over coming up.
  const maxBalls = ctx.maxBalls ?? null;
  const need = target !== null ? target - runs : null;
  if (
    overDone &&
    !ctx.isComplete &&
    maxBalls !== null &&
    maxBalls > 6 &&
    legalBalls === maxBalls - 6 &&
    (need === null || need > 0)
  )
    out.push({
      kind: "last-over",
      priority: 20,
      emoji: "⏳",
      title: "Last over",
      description: need !== null ? `Need ${need} off 6` : score,
      tone: "info",
    });

  return out.sort((a, b) => b.priority - a.priority);
}
