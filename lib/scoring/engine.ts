// The scoring engine: derives the full match state from the ball log, and
// implements every scorer action as a pure function (data in -> data out).
// The UI never computes transitions itself; undo is "drop the last entry".

import { abbreviateEntity } from "./format";
import { isLegal, isRetirement, isTeamWicket, normalizeWicket, WICKET_META } from "./rules";
import { inningsTotals } from "./stats";
import {
  EMPTY_LINEUP,
  type Ball,
  type BallInput,
  type Lineup,
  type MatchSetup,
  type TeamSetup,
} from "./types";

export type InningsEndReason = "OVERS" | "ALL_OUT" | "TARGET";

/** Balls a side gets in a super over. */
export const SUPER_OVER_BALLS = 6;
/** Wickets that end a super over innings (fewer when the side is smaller). */
export const SUPER_OVER_WICKETS = 2;

export interface InningsState {
  /** Same as `Ball.innings`: 0/1 for the match, 2+ for super overs. */
  index: number;
  /** 0 for the match itself, 1 for the first super over, and so on. */
  round: number;
  battingTeam: TeamSetup;
  bowlingTeam: TeamSetup;
  balls: Ball[];
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: ReturnType<typeof inningsTotals>["extras"];
  runRate: number;
  outIds: string[];
  maxWickets: number;
  maxBalls: number;
  isComplete: boolean;
  endReason: InningsEndReason | null;
}

export interface MatchResult {
  /** Index into setup.teams, or -1 for a tie. */
  winner: 0 | 1 | -1;
  text: string;
  /** The super over round that decided (or last tied) the match, when one was played. */
  superOver?: number;
}

export interface MatchState {
  setup: MatchSetup;
  /** The match's two innings. Super overs are kept apart, in `superOvers`. */
  innings: [InningsState, InningsState];
  /** Super overs played after a tie: one pair of innings per round. */
  superOvers: [InningsState, InningsState][];
  /** Index (`Ball.innings`) of the innings being played: 2+ during a super over. */
  current: number;
  /** Runs needed to win the chase of the current round, once known. */
  target: number | null;
  isOver: boolean;
  result: MatchResult | null;
}

export interface ScorerData {
  balls: Ball[];
  lineup: Lineup;
}

export class ScoringError extends Error {}

const maxWicketsFor = (team: TeamSetup, allowSinglePlayer: boolean) =>
  allowSinglePlayer
    ? team.playerIds.length
    : Math.max(team.playerIds.length - 1, 1);

/** Super over round of an innings index: 0 for the match itself. */
export const roundOf = (innings: number) => Math.floor(innings / 2);
export const isSuperOverInnings = (innings: number) => innings >= 2;
/** Balls of the match itself, without super overs (which don't count in player stats). */
export const matchBalls = <T extends { innings: number }>(balls: T[]) =>
  balls.filter((b) => !isSuperOverInnings(b.innings));

/**
 * Team batting in an innings. In each super over the side that batted second
 * in the previous round bats first.
 */
export const battingIndex = (innings: number) => ((roundOf(innings) + (innings % 2)) % 2) as 0 | 1;

function buildInnings(
  setup: MatchSetup,
  index: number,
  balls: Ball[],
  target: number | null,
): InningsState {
  const batting = battingIndex(index);
  const battingTeam = setup.teams[batting];
  const bowlingTeam = setup.teams[1 - batting];
  const totals = inningsTotals(balls);
  const superOver = isSuperOverInnings(index);
  const allOut = maxWicketsFor(battingTeam, setup.allowSinglePlayer);
  const maxWickets = superOver ? Math.min(SUPER_OVER_WICKETS, allOut) : allOut;
  const maxBalls = superOver ? SUPER_OVER_BALLS : setup.overs * 6;

  let endReason: InningsEndReason | null = null;
  if (target !== null && totals.runs >= target) endReason = "TARGET";
  else if (totals.wickets >= maxWickets) endReason = "ALL_OUT";
  else if (totals.legalBalls >= maxBalls) endReason = "OVERS";

  return {
    index,
    round: roundOf(index),
    battingTeam,
    bowlingTeam,
    balls,
    ...totals,
    outIds: balls.filter(isTeamWicket).map((b) => b.wicket!.playerOutId),
    maxWickets,
    maxBalls,
    isComplete: endReason !== null,
    endReason,
  };
}

export function computeResult(
  first: Pick<InningsState, "runs">,
  second: Pick<InningsState, "runs" | "wickets" | "maxWickets" | "maxBalls" | "legalBalls">,
  teams: [TeamSetup, TeamSetup],
): MatchResult {
  if (first.runs > second.runs)
    return {
      winner: 0,
      text: `${abbreviateEntity(teams[0].name)} won by ${first.runs - second.runs} runs`,
    };
  if (second.runs > first.runs) {
    const margin = second.maxWickets - second.wickets;
    return {
      winner: 1,
      text: `${abbreviateEntity(teams[1].name)} won by ${margin} wicket${margin === 1 ? "" : "s"} (${second.maxBalls - second.legalBalls} balls left)`,
    };
  }
  return { winner: -1, text: "Match Tied" };
}

const ordinal = (n: number) => `${n}${n === 2 ? "nd" : n === 3 ? "rd" : n === 1 ? "st" : "th"}`;

/** Result of a match that went to super overs, decided (or tied) in `round`. */
function superOverResult(
  [first, second]: [InningsState, InningsState],
  round: number,
  totalRounds: number,
): MatchResult {
  const name = totalRounds > 1 ? `${ordinal(round)} super over` : "super over";
  if (first.runs === second.runs)
    return { winner: -1, text: `Match Tied (${name} tied)`, superOver: round };
  const defended = first.runs > second.runs;
  const winning = defended ? first : second;
  const margin = defended
    ? `by ${first.runs - second.runs} run${first.runs - second.runs === 1 ? "" : "s"}`
    : `${second.maxBalls - second.legalBalls} ball${second.maxBalls - second.legalBalls === 1 ? "" : "s"} left`;
  return {
    winner: battingIndex(winning.index),
    text: `${abbreviateEntity(winning.battingTeam.name)} won the ${name} (${margin})`,
    superOver: round,
  };
}

interface Round {
  innings: [InningsState, InningsState];
  started: boolean;
  target: number | null;
  done: boolean;
}

function buildRound(setup: MatchSetup, round: number, balls: Ball[]): Round {
  const base = round * 2;
  const first = buildInnings(setup, base, balls.filter((b) => b.innings === base), null);
  const secondBalls = balls.filter((b) => b.innings === base + 1);
  const started = first.isComplete || secondBalls.length > 0;
  const target = started ? first.runs + 1 : null;
  const second = buildInnings(setup, base + 1, secondBalls, target);
  return { innings: [first, second], started, target, done: started && second.isComplete };
}

export function replay(setup: MatchSetup, balls: Ball[]): MatchState {
  // Super overs in play: the ones chosen, plus any that already have balls.
  const chosen = balls.reduce((n, b) => Math.max(n, roundOf(b.innings)), setup.superOvers ?? 0);

  const rounds = [buildRound(setup, 0, balls)];
  const tied = (r: Round) => r.done && r.innings[0].runs === r.innings[1].runs;
  while (tied(rounds[rounds.length - 1]) && rounds.length <= chosen)
    rounds.push(buildRound(setup, rounds.length, balls));

  const last = rounds[rounds.length - 1];
  const n = rounds.length - 1;
  const isOver = last.done;
  const main = rounds[0];

  return {
    setup,
    innings: main.innings,
    superOvers: rounds.slice(1).map((r) => r.innings),
    current: n * 2 + (last.started ? 1 : 0),
    target: last.target,
    isOver,
    result: !isOver
      ? null
      : n === 0
        ? computeResult(main.innings[0], main.innings[1], setup.teams)
        : superOverResult(last.innings, n, n),
  };
}

/** Every innings in order: the match's two, then each super over's. */
export const allInnings = (s: MatchState): InningsState[] => [...s.innings, ...s.superOvers.flat()];

/** The innings with this index (`Ball.innings`), if it is being or has been played. */
export const inningsAt = (s: MatchState, index: number): InningsState | undefined =>
  index < 2 ? s.innings[index as 0 | 1] : s.superOvers[roundOf(index) - 1]?.[index % 2];

export const currentInnings = (s: MatchState) => inningsAt(s, s.current)!;

/** "1st innings", "2nd innings", "Super over", "Super over 2", ... */
export function inningsLabel(inn: Pick<InningsState, "index" | "round">) {
  if (inn.round === 0) return inn.index === 0 ? "1st innings" : "2nd innings";
  return inn.round === 1 ? "Super over" : `Super over ${inn.round}`;
}

/** True while the side batting second in the current round is chasing. */
export const isChasing = (s: MatchState) => !s.isOver && s.current % 2 === 1 && s.target !== null;

/**
 * Whether the scorer can start a(nother) super over: the match (or the last
 * super over) has just ended in a tie.
 */
export const canStartSuperOver = (s: MatchState) => s.isOver && s.result?.winner === -1;

/**
 * The fewest overs a match can be changed to without cutting off balls that
 * have already been bowled in either innings.
 */
export function minOversFor(balls: Ball[]): number {
  const legal = (i: 0 | 1) => balls.filter((b) => b.innings === i && isLegal(b)).length;
  return Math.max(1, Math.ceil(Math.max(legal(0), legal(1)) / 6));
}

/**
 * Result for display: the engine's result when the match is over, or — for a
 * match marked ended without a natural finish (legacy data) — the result
 * computed from the scores as they stand.
 */
export function resultOf(state: MatchState, hasEnded: boolean): MatchResult | null {
  if (state.result) return state.result;
  if (!hasEnded) return null;
  return computeResult(state.innings[0], state.innings[1], state.setup.teams);
}

// ---------------------------------------------------------------- lineup

const atCrease = (l: Lineup) =>
  [l.strikerId, l.nonStrikerId].filter((id): id is string => !!id);

/** Players of the batting side who can still come in (retired players included). */
export function availableBatsmen(state: MatchState, lineup: Lineup) {
  const inn = currentInnings(state);
  const crease = atCrease(lineup);
  return inn.battingTeam.playerIds.filter(
    (id) => !inn.outIds.includes(id) && !crease.includes(id),
  );
}

/** Puts a lone batsman on strike when nobody else can come in; clears a finished innings. */
export function normalizeLineup(state: MatchState, lineup: Lineup): Lineup {
  if (state.isOver || currentInnings(state).isComplete) return EMPTY_LINEUP;
  if (
    !lineup.strikerId &&
    lineup.nonStrikerId &&
    availableBatsmen(state, lineup).length === 0
  )
    return { ...lineup, strikerId: lineup.nonStrikerId, nonStrikerId: null };
  return lineup;
}

export function pending(state: MatchState, lineup: Lineup) {
  if (state.isOver)
    return { batsmenNeeded: 0, bowlerNeeded: false, canScore: false };
  const emptySlots = (lineup.strikerId ? 0 : 1) + (lineup.nonStrikerId ? 0 : 1);
  const batsmenNeeded = Math.min(
    emptySlots,
    availableBatsmen(state, lineup).length,
  );
  const bowlerNeeded = !lineup.bowlerId;
  return {
    batsmenNeeded,
    bowlerNeeded,
    canScore: !!lineup.strikerId && !bowlerNeeded && batsmenNeeded === 0,
  };
}

/** Who should be where after `ball` (which is already part of `stateAfter`). */
export function lineupAfterBall(
  stateAfter: MatchState,
  ball: Ball,
  before: Lineup,
): Lineup {
  let striker: string | null = ball.batsmanId;
  let nonStriker: string | null =
    ball.nonStrikerId !== undefined && ball.nonStrikerId !== null
      ? ball.nonStrikerId
      : before.strikerId === ball.batsmanId
        ? before.nonStrikerId
        : before.strikerId;
  let bowler: string | null = before.bowlerId ?? ball.bowlerId;

  if (isRetirement(ball)) {
    const out = ball.wicket!.playerOutId;
    if (striker === out) striker = null;
    if (nonStriker === out) nonStriker = null;
    return normalizeLineup(stateAfter, {
      strikerId: striker,
      nonStrikerId: nonStriker,
      bowlerId: bowler,
    });
  }

  bowler = ball.bowlerId;

  // Batsmen cross for every odd number of runs actually run.
  if (ball.runs % 2 === 1) [striker, nonStriker] = [nonStriker, striker];

  if (ball.wicket) {
    const out = ball.wicket.playerOutId;
    if (striker === out) striker = null;
    else if (nonStriker === out) nonStriker = null;
  }

  const inn = inningsAt(stateAfter, ball.innings);
  if (!inn || inn.isComplete) return EMPTY_LINEUP;

  if (isLegal(ball) && inn.legalBalls % 6 === 0) {
    [striker, nonStriker] = [nonStriker, striker];
    bowler = null;
  }

  return normalizeLineup(stateAfter, {
    strikerId: striker,
    nonStrikerId: nonStriker,
    bowlerId: bowler,
  });
}

/** Bowler of the last completed over in the current innings (can't bowl the next one). */
export function lastOverBowler(state: MatchState) {
  const inn = currentInnings(state);
  if (!inn.legalBalls || inn.legalBalls % 6 !== 0) return null;
  for (let i = inn.balls.length - 1; i >= 0; i--)
    if (isLegal(inn.balls[i])) return inn.balls[i].bowlerId;
  return null;
}

// ---------------------------------------------------------------- actions

function assertPlayer(team: TeamSetup, id: string, role: string) {
  if (!team.playerIds.includes(id))
    throw new ScoringError(`${role} is not part of ${team.name}`);
}

/**
 * A player shared by both teams can't bowl while batting. Putting the current
 * bowler in to bat takes them off, so the scorer picks who finishes the over.
 */
function offBowlingIfBatting(lineup: Lineup): Lineup {
  return lineup.bowlerId && atCrease(lineup).includes(lineup.bowlerId)
    ? { ...lineup, bowlerId: null }
    : lineup;
}

export function addBall(
  setup: MatchSetup,
  data: ScorerData,
  input: BallInput,
): ScorerData {
  const state = replay(setup, data.balls);
  const { lineup } = data;
  const status = pending(state, lineup);
  if (!status.canScore)
    throw new ScoringError(
      state.isOver ? "Match is over" : "Select players before scoring",
    );
  if (!Number.isInteger(input.runs) || input.runs < 0 || input.runs > 9)
    throw new ScoringError("Runs must be between 0 and 9");
  if (input.wicket?.kind === "RETIRED_HURT")
    throw new ScoringError("Use retire() for retirements");

  const striker = lineup.strikerId!;
  const inn = currentInnings(state);
  if (atCrease(lineup).includes(lineup.bowlerId!))
    throw new ScoringError("The bowler is batting: pick another bowler");

  let wicket: Ball["wicket"] = null;
  if (input.wicket) {
    const playerOutId = input.wicket.playerOutId ?? striker;
    if (playerOutId !== striker && playerOutId !== lineup.nonStrikerId)
      throw new ScoringError("Dismissed player is not at the crease");
    if (playerOutId !== striker && input.wicket.kind !== "RUN_OUT")
      throw new ScoringError("Only a run out can dismiss the non-striker");
    const meta = WICKET_META[input.wicket.kind];
    if (meta.needsFielder) {
      if (!input.wicket.fielderId) throw new ScoringError("Select a fielder");
      assertPlayer(inn.bowlingTeam, input.wicket.fielderId, "Fielder");
      if (atCrease(lineup).includes(input.wicket.fielderId))
        throw new ScoringError("A batter can't be the fielder");
    }
    wicket = normalizeWicket(
      {
        kind: input.wicket.kind,
        playerOutId,
        fielderId: meta.needsFielder ? input.wicket.fielderId! : null,
      },
      lineup.bowlerId!,
    );
  }

  const ball: Ball = {
    seq: data.balls.length,
    innings: state.current,
    batsmanId: striker,
    nonStrikerId: lineup.nonStrikerId,
    bowlerId: lineup.bowlerId!,
    runs: input.runs,
    extra: input.extra ?? null,
    wicket,
  };
  const balls = [...data.balls, ball];
  return { balls, lineup: lineupAfterBall(replay(setup, balls), ball, lineup) };
}

/** Records a retirement (not a delivery). The player can bat again later. */
export function retire(
  setup: MatchSetup,
  data: ScorerData,
  playerId: string,
): ScorerData {
  const state = replay(setup, data.balls);
  if (state.isOver) throw new ScoringError("Match is over");
  const { lineup } = data;
  if (!lineup.strikerId) throw new ScoringError("Select batsmen first");
  if (!atCrease(lineup).includes(playerId))
    throw new ScoringError("Player is not at the crease");
  const inn = currentInnings(state);
  const bowlerId =
    lineup.bowlerId ?? inn.balls[inn.balls.length - 1]?.bowlerId ?? null;
  if (!bowlerId) throw new ScoringError("Select a bowler first");

  const entry: Ball = {
    seq: data.balls.length,
    innings: state.current,
    batsmanId: lineup.strikerId,
    nonStrikerId: lineup.nonStrikerId,
    bowlerId,
    runs: 0,
    extra: null,
    wicket: { kind: "RETIRED_HURT", playerOutId: playerId, fielderId: null },
  };
  const balls = [...data.balls, entry];
  return { balls, lineup: lineupAfterBall(replay(setup, balls), entry, lineup) };
}

/** Removes the last entry and restores the lineup exactly as it was before it. */
export function undo(setup: MatchSetup, data: ScorerData): ScorerData {
  const last = data.balls[data.balls.length - 1];
  if (!last) return data;
  const balls = data.balls.slice(0, -1);

  let nonStrikerId = last.nonStrikerId ?? null;
  if (last.nonStrikerId === undefined || last.nonStrikerId === null) {
    // Legacy balls don't know the non-striker: pick the most recent partner.
    const candidates = atCrease(data.lineup).filter((id) => id !== last.batsmanId);
    const prior = balls.filter((b) => b.innings === last.innings);
    const lastSeen = (id: string) => {
      for (let i = prior.length - 1; i >= 0; i--)
        if (prior[i].batsmanId === id || prior[i].nonStrikerId === id) return i;
      return -1;
    };
    candidates.sort((a, b) => lastSeen(b) - lastSeen(a));
    nonStrikerId = candidates[0] ?? null;
    if (nonStrikerId && lastSeen(nonStrikerId) === -1 && prior.length) {
      // The partner only came in after `last`; we can't know who it was.
      nonStrikerId = null;
    }
  }

  if (isRetirement(last))
    return {
      balls,
      lineup: {
        strikerId: last.batsmanId,
        nonStrikerId: last.nonStrikerId ?? null,
        bowlerId: data.lineup.bowlerId,
      },
    };

  return {
    balls,
    lineup: { strikerId: last.batsmanId, nonStrikerId, bowlerId: last.bowlerId },
  };
}

/** Fills empty batting slots (striker first) with the chosen players. */
export function selectBatsmen(
  setup: MatchSetup,
  data: ScorerData,
  playerIds: string[],
): ScorerData {
  const state = replay(setup, data.balls);
  const available = availableBatsmen(state, data.lineup);
  for (const id of playerIds)
    if (!available.includes(id))
      throw new ScoringError("Player is out or already batting");
  if (new Set(playerIds).size !== playerIds.length)
    throw new ScoringError("Select different players");

  const queue = [...playerIds];
  const lineup = { ...data.lineup };
  if (!lineup.strikerId) lineup.strikerId = queue.shift() ?? null;
  if (!lineup.nonStrikerId) lineup.nonStrikerId = queue.shift() ?? null;
  if (queue.length) throw new ScoringError("Too many batsmen selected");
  return { ...data, lineup: normalizeLineup(state, offBowlingIfBatting(lineup)) };
}

export function selectBowler(
  setup: MatchSetup,
  data: ScorerData,
  bowlerId: string,
): ScorerData {
  const state = replay(setup, data.balls);
  assertPlayer(currentInnings(state).bowlingTeam, bowlerId, "Bowler");
  if (atCrease(data.lineup).includes(bowlerId))
    throw new ScoringError("Player is batting");
  return { ...data, lineup: { ...data.lineup, bowlerId } };
}

/** Manual override from settings: replace the batsmen at the crease. */
export function setBatsmen(
  setup: MatchSetup,
  data: ScorerData,
  strikerId: string | null,
  nonStrikerId: string | null,
): ScorerData {
  const state = replay(setup, data.balls);
  const inn = currentInnings(state);
  for (const id of [strikerId, nonStrikerId]) {
    if (!id) continue;
    assertPlayer(inn.battingTeam, id, "Batsman");
    if (inn.outIds.includes(id)) throw new ScoringError("Player is out");
  }
  if (strikerId && strikerId === nonStrikerId)
    throw new ScoringError("Select different players");
  return {
    ...data,
    lineup: normalizeLineup(
      state,
      offBowlingIfBatting({ ...data.lineup, strikerId, nonStrikerId }),
    ),
  };
}

export function swapStrike(data: ScorerData): ScorerData {
  const { strikerId, nonStrikerId } = data.lineup;
  if (!strikerId || !nonStrikerId) return data;
  return {
    ...data,
    lineup: { ...data.lineup, strikerId: nonStrikerId, nonStrikerId: strikerId },
  };
}
