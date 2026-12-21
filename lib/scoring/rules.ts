// Per-ball cricket rules. Every "who gets credited with what" decision lives here.

import type { Ball, Extra, WicketKind } from "./types";

type BallLike = Pick<Ball, "runs" | "extra" | "wicket">;

export const WICKET_META: Record<
  WicketKind,
  {
    label: string;
    short: string;
    needsFielder: boolean;
    creditedToBowler: boolean;
  }
> = {
  BOWLED: { label: "Bowled", short: "b", needsFielder: false, creditedToBowler: true },
  LBW: { label: "LBW", short: "lbw", needsFielder: false, creditedToBowler: true },
  CAUGHT: { label: "Caught", short: "c", needsFielder: true, creditedToBowler: true },
  CAUGHT_AND_BOWLED: { label: "Caught & Bowled", short: "c & b", needsFielder: false, creditedToBowler: true },
  RUN_OUT: { label: "Run Out", short: "run out", needsFielder: true, creditedToBowler: false },
  STUMPED: { label: "Stumped", short: "st", needsFielder: true, creditedToBowler: true },
  HIT_WICKET: { label: "Hit Wicket", short: "hit wkt", needsFielder: false, creditedToBowler: true },
  RETIRED_HURT: { label: "Retired Hurt", short: "retired hurt", needsFielder: false, creditedToBowler: false },
};

export const WICKET_KINDS = Object.keys(WICKET_META) as WicketKind[];

/**
 * A catch taken by the bowler is "caught & bowled". Scorers often just tap the
 * bowler in the catch list, so the engine, sync and the backfill all record it
 * the same way.
 */
export function normalizeWicket<W extends NonNullable<Ball["wicket"]>>(
  wicket: W,
  bowlerId: string,
): W {
  return wicket.kind === "CAUGHT" && wicket.fielderId === bowlerId
    ? { ...wicket, kind: "CAUGHT_AND_BOWLED", fielderId: null }
    : wicket;
}

/** Retirements are log entries, not deliveries. */
export const isDelivery = (b: BallLike) => b.wicket?.kind !== "RETIRED_HURT";

export const isRetirement = (b: BallLike) => b.wicket?.kind === "RETIRED_HURT";

/** Counts towards the 6 balls of an over. */
export const isLegal = (b: BallLike) =>
  isDelivery(b) && b.extra !== "WIDE" && b.extra !== "NO_BALL";

const penalty = (extra?: Extra | null) =>
  extra === "WIDE" || extra === "NO_BALL" ? 1 : 0;

export const teamRuns = (b: BallLike) =>
  isDelivery(b) ? b.runs + penalty(b.extra) : 0;

/** Runs credited to the striker: off the bat, including off a no-ball. */
export const batsmanRuns = (b: BallLike) =>
  isDelivery(b) && (!b.extra || b.extra === "NO_BALL") ? b.runs : 0;

/** Balls faced: everything except wides (no-balls count as faced). */
export const isFacedByBatsman = (b: BallLike) =>
  isDelivery(b) && b.extra !== "WIDE";

/** Runs charged to the bowler: everything except byes. */
export const bowlerRuns = (b: BallLike) =>
  b.extra === "BYE" ? 0 : teamRuns(b);

export const extraRuns = (b: BallLike) => {
  if (!isDelivery(b)) return 0;
  switch (b.extra) {
    case "WIDE":
      return 1 + b.runs;
    case "NO_BALL":
      return 1;
    case "BYE":
      return b.runs;
    default:
      return 0;
  }
};

/** Counts towards the batting team's wickets. */
export const isTeamWicket = (b: BallLike) => !!b.wicket && !isRetirement(b);

export const isBowlerWicket = (b: BallLike) =>
  !!b.wicket && WICKET_META[b.wicket.kind].creditedToBowler;

export const isFour = (b: BallLike) =>
  isDelivery(b) && (!b.extra || b.extra === "NO_BALL") && !b.wicket && b.runs === 4;

export const isSix = (b: BallLike) =>
  isDelivery(b) && (!b.extra || b.extra === "NO_BALL") && !b.wicket && b.runs === 6;

/** A legal delivery that conceded nothing to the bowler (wickets included). */
export const isBowlerDot = (b: BallLike) => isLegal(b) && bowlerRuns(b) === 0;

/** A legal delivery the batsman faced without scoring and without extras. */
export const isBatsmanDot = (b: BallLike) =>
  isLegal(b) && !b.extra && b.runs === 0 && !b.wicket;

/** Fielder credited for a dismissal (caught & bowled credits the bowler). */
export const fielderOf = (b: Pick<Ball, "wicket" | "bowlerId">) => {
  if (!b.wicket) return null;
  if (b.wicket.kind === "CAUGHT_AND_BOWLED") return b.bowlerId;
  if (WICKET_META[b.wicket.kind].needsFielder) return b.wicket.fielderId ?? null;
  return null;
};

export type BallTone = "wicket" | "four" | "six" | "extra" | "dot" | "runs";

/**
 * How a ball bubble is coloured. Any 4 or 6 is coloured, extras too (Wd4,
 * NB6, B4), so the bubble shows what came off the ball, not who scored it.
 */
export function ballTone(b: BallLike): BallTone {
  if (isRetirement(b)) return "extra";
  if (b.wicket) return "wicket";
  if (b.runs === 4) return "four";
  if (b.runs === 6) return "six";
  if (b.extra) return "extra";
  return b.runs === 0 ? "dot" : "runs";
}

/** Short label used in ball bubbles: "4", "W", "W1", "Wd", "Wd2", "NB4", "B2", "RH". */
export function ballLabel(b: BallLike): string {
  if (isRetirement(b)) return "RH";
  if (b.wicket) return b.runs ? `W${b.runs}` : "W";
  switch (b.extra) {
    case "WIDE":
      return b.runs ? `Wd${b.runs}` : "Wd";
    case "NO_BALL":
      return b.runs ? `NB${b.runs}` : "NB";
    case "BYE":
      return `B${b.runs}`;
    default:
      return String(b.runs);
  }
}
