// How a profile's match history travels from /api/history to the browser: every
// match with its rosters and balls, once. Players and teams are named by their
// place in a list and a ball is a few numbers, which makes it many times smaller
// than sending each ball as an object under everyone it involves.

import { toCapPeriod, type CapPeriod } from "@/lib/cap-period";
import {
  matchBalls,
  replay,
  resultOf,
  type Ball,
  type Extra,
  type MatchResult,
  type MatchSetup,
  type MatchState,
  type WicketKind,
} from "@/lib/scoring";

/** Bump when the shape changes: a page from before a deploy may meet the new API. */
export const HISTORY_VERSION = 1;

// Sent as positions, so only ever add to the end of these.
const EXTRAS: (Extra | null)[] = [null, "WIDE", "NO_BALL", "BYE"];
const WICKETS: (WicketKind | null)[] = [
  null,
  "BOWLED",
  "LBW",
  "CAUGHT",
  "CAUGHT_AND_BOWLED",
  "RUN_OUT",
  "STUMPED",
  "HIT_WICKET",
  "RETIRED_HURT",
];
/** Numbers per ball: innings, batsman, non-striker, bowler, runs, extra, wicket, who's out, fielder. */
const BALL_SIZE = 9;

export interface PackedMatch {
  id: string;
  name: string;
  /** Milliseconds. */
  at: number;
  overs: number;
  ended: boolean;
  single: boolean;
  /** Positions in `teams`; the first bats first. */
  teams: [number, number];
  /** Who played for each side, when that isn't the team as it is now. Positions in `players`. */
  squads?: [number[], number[]];
  /** All balls in order, BALL_SIZE numbers each. -1 is nobody. */
  balls: number[];
}

export interface PackedHistory {
  v: number;
  /** Everyone on the profile, whether they've played or not. */
  players: [id: string, name: string][];
  /** Rosters are positions in `players`. */
  teams: { id: string; name: string; players: number[] }[];
  /** Newest first. */
  matches: PackedMatch[];
  /** Missing from answers kept since before it existed. */
  capPeriod?: CapPeriod;
}

export interface HistoryMatch {
  id: string;
  name: string;
  createdAt: Date;
  hasEnded: boolean;
  setup: MatchSetup;
  teams: { id: string; name: string; players: { id: string; name: string }[] }[];
  /** Balls that count in player stats: the match's innings, without super overs. */
  balls: Ball[];
  state: MatchState;
  result: MatchResult | null;
}

export interface History {
  /** Names by id. */
  players: Map<string, string>;
  /** Newest first. */
  matches: HistoryMatch[];
  /** Which matches decide the caps, and what Records opens on. */
  capPeriod: CapPeriod;
}

/** A match's stored parts, replayed. teams[0] bats first. */
export function playedMatch(m: {
  id: string;
  name: string;
  createdAt: Date;
  hasEnded: boolean;
  overs: number;
  allowSinglePlayer: boolean;
  teams: HistoryMatch["teams"];
  log: Ball[];
}): HistoryMatch {
  const side = (i: 0 | 1) => ({
    id: m.teams[i].id,
    name: m.teams[i].name,
    playerIds: m.teams[i].players.map((p) => p.id),
  });
  const setup: MatchSetup = {
    overs: m.overs,
    allowSinglePlayer: m.allowSinglePlayer,
    teams: [side(0), side(1)],
  };
  const state = replay(setup, m.log);
  return {
    id: m.id,
    name: m.name,
    createdAt: m.createdAt,
    hasEnded: m.hasEnded,
    setup,
    teams: m.teams,
    balls: matchBalls(m.log),
    state,
    result: resultOf(state, m.hasEnded),
  };
}

export function packBalls(log: Ball[], indexOf: (playerId: string) => number) {
  const at = (id: string | null | undefined) => (id ? indexOf(id) : -1);
  return log.flatMap((b) => [
    b.innings,
    at(b.batsmanId),
    at(b.nonStrikerId),
    at(b.bowlerId),
    b.runs,
    EXTRAS.indexOf(b.extra ?? null),
    WICKETS.indexOf(b.wicket?.kind ?? null),
    at(b.wicket?.playerOutId),
    at(b.wicket?.fielderId),
  ]);
}

export function unpackBalls(packed: number[], idAt: (index: number) => string): Ball[] {
  const idOrNull = (i: number) => (i < 0 ? null : idAt(i));
  const balls: Ball[] = [];
  for (let i = 0; i < packed.length; i += BALL_SIZE) {
    const [innings, batsman, nonStriker, bowler, runs, extra, wicket, out, fielder] =
      packed.slice(i, i + BALL_SIZE);
    const kind = WICKETS[wicket];
    balls.push({
      seq: i / BALL_SIZE,
      innings,
      batsmanId: idAt(batsman),
      nonStrikerId: idOrNull(nonStriker),
      bowlerId: idAt(bowler),
      runs,
      extra: EXTRAS[extra],
      wicket: kind ? { kind, playerOutId: idAt(out), fielderId: idOrNull(fielder) } : null,
    });
  }
  return balls;
}

export function unpackHistory(packed: PackedHistory): History {
  if (packed.v !== HISTORY_VERSION)
    throw new Error("BallByBall was updated. Reload the page.");
  const idAt = (i: number) => packed.players[i]?.[0] ?? "";
  const named = (squad: number[]) =>
    squad.map((i) => ({ id: packed.players[i][0], name: packed.players[i][1] }));
  const teams = packed.teams.map((t) => ({ id: t.id, name: t.name, players: named(t.players) }));
  return {
    capPeriod: toCapPeriod(packed.capPeriod),
    players: new Map(packed.players),
    matches: packed.matches.map((m) =>
      playedMatch({
        id: m.id,
        name: m.name,
        createdAt: new Date(m.at),
        hasEnded: m.ended,
        overs: m.overs,
        allowSinglePlayer: m.single,
        teams: m.teams.map((i, side) => (m.squads ? { ...teams[i], players: named(m.squads[side]) } : teams[i])),
        log: unpackBalls(m.balls, idAt),
      }),
    ),
  };
}
