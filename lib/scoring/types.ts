// Core, framework-free types for the scoring engine.
// These mirror the Prisma `BallEvent` model but are usable on client, server,
// tests and scripts alike.

export type Extra = "WIDE" | "NO_BALL" | "BYE";

export type WicketKind =
  | "BOWLED"
  | "LBW"
  | "CAUGHT"
  | "CAUGHT_AND_BOWLED"
  | "RUN_OUT"
  | "STUMPED"
  | "HIT_WICKET"
  // Not a dismissal and not a delivery: the batsman leaves the crease and may
  // come back later. Recorded in the log so it can be undone like anything else.
  | "RETIRED_HURT";

export interface Wicket {
  kind: WicketKind;
  playerOutId: string;
  fielderId?: string | null;
}

export interface Ball {
  /** 0-based, contiguous order within the match. */
  seq: number;
  /**
   * 0 = first innings, 1 = second innings. Super overs continue the count:
   * 2/3 are the first super over, 4/5 the second, and so on.
   */
  innings: number;
  /** Striker, i.e. the batsman who faced the delivery. */
  batsmanId: string;
  /** Null for data migrated from the legacy format. */
  nonStrikerId?: string | null;
  bowlerId: string;
  /** Runs run or hit on this delivery (excludes the 1-run wide/no-ball penalty). */
  runs: number;
  extra?: Extra | null;
  wicket?: Wicket | null;
}

/** A ball before it has been placed in the log (seq/innings/players are filled by the engine). */
export interface BallInput {
  runs: number;
  extra?: Extra | null;
  wicket?: { kind: WicketKind; playerOutId?: string; fielderId?: string | null } | null;
}

export interface Lineup {
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
}

export const EMPTY_LINEUP: Lineup = {
  strikerId: null,
  nonStrikerId: null,
  bowlerId: null,
};

export interface TeamSetup {
  id: string;
  name: string;
  playerIds: string[];
}

export interface MatchSetup {
  overs: number;
  allowSinglePlayer: boolean;
  /** teams[0] bats first. */
  teams: [TeamSetup, TeamSetup];
  /**
   * Super overs the scorer has chosen to play after a tie, before any of their
   * balls exist. Rounds that already have balls are always played.
   */
  superOvers?: number;
}
