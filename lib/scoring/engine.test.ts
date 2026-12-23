import { describe, expect, it } from "vitest";

import {
  addBall,
  allInnings,
  availableBatsmen,
  canStartSuperOver,
  currentInnings,
  isChasing,
  matchBalls,
  lastOverBowler,
  minOversFor,
  pending,
  replay,
  retire,
  ScoringError,
  selectBatsmen,
  selectBowler,
  setBatsmen,
  swapStrike,
  undo,
  type ScorerData,
} from "./engine";
import { battingLine, bowlingLine, currentOver, fallOfWickets, fieldingLine, hatTricks, inningsTotals, maidens, oversStr, splitOvers } from "./stats";
import { EMPTY_LINEUP, type BallInput, type MatchSetup } from "./types";

// Team A: a1..a4 bats first, Team B: b1..b4
const team = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
const setupOf = (over: Partial<MatchSetup> & { size?: number } = {}): MatchSetup => {
  const size = over.size ?? 4;
  return {
    overs: over.overs ?? 2,
    allowSinglePlayer: over.allowSinglePlayer ?? false,
    teams: [
      { id: "A", name: "Alpha Team", playerIds: team("a", size) },
      { id: "B", name: "Bravo Team", playerIds: team("b", size) },
    ],
  };
};

const empty: ScorerData = { balls: [], lineup: EMPTY_LINEUP };

/** Starts an innings with the given openers and bowler. */
function start(setup: MatchSetup, data: ScorerData, striker: string, non: string | null, bowler: string) {
  const d = selectBatsmen(setup, data, non ? [striker, non] : [striker]);
  return selectBowler(setup, d, bowler);
}

const runs = (n: number): BallInput => ({ runs: n });
const play = (setup: MatchSetup, data: ScorerData, inputs: BallInput[]) =>
  inputs.reduce((d, i) => addBall(setup, d, i), data);

describe("strike rotation", () => {
  const s = setupOf();
  const base = start(s, empty, "a1", "a2", "b1");

  it.each([
    [0, "a1"],
    [1, "a2"],
    [2, "a1"],
    [3, "a2"],
    [4, "a1"],
    [5, "a2"],
    [6, "a1"],
  ])("%i run(s) -> %s on strike", (r, expected) => {
    expect(addBall(s, base, runs(r)).lineup.strikerId).toBe(expected);
  });

  it("byes and wides rotate strike on odd runs", () => {
    expect(addBall(s, base, { runs: 1, extra: "BYE" }).lineup.strikerId).toBe("a2");
    expect(addBall(s, base, { runs: 3, extra: "BYE" }).lineup.strikerId).toBe("a2");
    expect(addBall(s, base, { runs: 1, extra: "WIDE" }).lineup.strikerId).toBe("a2");
    expect(addBall(s, base, { runs: 0, extra: "WIDE" }).lineup.strikerId).toBe("a1");
    expect(addBall(s, base, { runs: 1, extra: "NO_BALL" }).lineup.strikerId).toBe("a2");
    expect(addBall(s, base, { runs: 4, extra: "NO_BALL" }).lineup.strikerId).toBe("a1");
  });

  it("end of over swaps strike and asks for a new bowler", () => {
    const d = play(s, base, [0, 0, 0, 0, 0, 0].map(runs));
    expect(d.lineup).toEqual({ strikerId: "a2", nonStrikerId: "a1", bowlerId: null });
    const state = replay(s, d.balls);
    expect(pending(state, d.lineup)).toMatchObject({ bowlerNeeded: true, canScore: false });
    expect(lastOverBowler(state)).toBe("b1");
  });

  it("a single off the last ball keeps the striker for the next over", () => {
    const d = play(s, base, [0, 0, 0, 0, 0, 1].map(runs));
    expect(d.lineup.strikerId).toBe("a1");
  });

  it("extras don't complete an over", () => {
    const d = play(s, base, [
      ...[0, 0, 0, 0, 0].map(runs),
      { runs: 0, extra: "WIDE" },
      { runs: 0, extra: "NO_BALL" },
    ]);
    expect(d.lineup.bowlerId).toBe("b1");
    expect(currentOver(currentInnings(replay(s, d.balls)).balls)).toHaveLength(7);
  });

  it("manual swap", () => {
    expect(swapStrike(base).lineup.strikerId).toBe("a2");
  });
});

describe("crediting", () => {
  const s = setupOf();
  const base = start(s, empty, "a1", "a2", "b1");

  it("wide runs go to extras and bowler, never to the batsman", () => {
    const d = addBall(s, base, { runs: 4, extra: "WIDE" });
    const inn = currentInnings(replay(s, d.balls));
    expect(inn.runs).toBe(5);
    expect(inn.extras.total).toBe(5);
    expect(battingLine(inn.balls, "a1")).toMatchObject({ runs: 0, balls: 0 });
    expect(bowlingLine(inn.balls, "b1")).toMatchObject({ runs: 5, balls: 0 });
  });

  it("no-ball: bat runs to batsman (ball faced), penalty to extras, all to bowler", () => {
    const d = addBall(s, base, { runs: 6, extra: "NO_BALL" });
    const inn = currentInnings(replay(s, d.balls));
    expect(inn.runs).toBe(7);
    expect(inn.legalBalls).toBe(0);
    expect(battingLine(inn.balls, "a1")).toMatchObject({ runs: 6, balls: 1, sixes: 1 });
    expect(bowlingLine(inn.balls, "b1")).toMatchObject({ runs: 7, balls: 0 });
  });

  it("byes are not charged to the bowler and don't break a maiden", () => {
    const d = play(s, base, [runs(0), { runs: 4, extra: "BYE" }, runs(0), runs(0), runs(0), runs(0)]);
    const inn = currentInnings(replay(s, d.balls));
    expect(inn.runs).toBe(4);
    expect(battingLine(inn.balls, "a1").runs).toBe(0);
    expect(bowlingLine(inn.balls, "b1")).toMatchObject({ runs: 0, balls: 6, maidens: 1 });
  });

  it("4 byes are not a boundary", () => {
    const d = addBall(s, base, { runs: 4, extra: "BYE" });
    expect(battingLine(d.balls, "a1").fours).toBe(0);
  });

  it("run out is not the bowler's wicket, hit wicket is", () => {
    let d = addBall(s, base, { runs: 0, wicket: { kind: "RUN_OUT", fielderId: "b2" } });
    d = selectBatsmen(s, d, ["a3"]);
    d = addBall(s, d, { runs: 0, wicket: { kind: "HIT_WICKET" } });
    const inn = currentInnings(replay(s, d.balls));
    expect(inn.wickets).toBe(2);
    expect(bowlingLine(inn.balls, "b1").wickets).toBe(1);
    expect(fieldingLine(inn.balls, "b2").runOuts).toBe(1);
  });

  it("caught & bowled credits the bowler with the catch", () => {
    const d = addBall(s, base, { runs: 0, wicket: { kind: "CAUGHT_AND_BOWLED" } });
    expect(fieldingLine(d.balls, "b1").catches).toBe(1);
  });

  it("a catch taken by the bowler is recorded as caught & bowled", () => {
    const d = addBall(s, base, { runs: 0, wicket: { kind: "CAUGHT", fielderId: "b1" } });
    expect(d.balls[0].wicket).toEqual({ kind: "CAUGHT_AND_BOWLED", playerOutId: "a1", fielderId: null });
    expect(bowlingLine(d.balls, "b1").wickets).toBe(1);
    expect(fieldingLine(d.balls, "b1").catches).toBe(1);
  });
});

describe("wickets and batsman selection", () => {
  const s = setupOf();
  const base = start(s, empty, "a1", "a2", "b1");

  it("caught mid-over: new batsman takes strike", () => {
    let d = addBall(s, base, { runs: 0, wicket: { kind: "CAUGHT", fielderId: "b3" } });
    expect(d.lineup).toEqual({ strikerId: null, nonStrikerId: "a2", bowlerId: "b1" });
    expect(pending(replay(s, d.balls), d.lineup).batsmenNeeded).toBe(1);
    d = selectBatsmen(s, d, ["a3"]);
    expect(d.lineup.strikerId).toBe("a3");
  });

  it("wicket on the last ball: survivor faces next over, new batsman at non-striker", () => {
    let d = play(s, base, [0, 0, 0, 0, 0].map(runs));
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    expect(d.lineup).toEqual({ strikerId: "a2", nonStrikerId: null, bowlerId: null });
    d = selectBatsmen(s, d, ["a3"]);
    expect(d.lineup.nonStrikerId).toBe("a3");
  });

  it("run out of the non-striker: striker keeps strike and is credited the ball", () => {
    let d = addBall(s, base, { runs: 0, wicket: { kind: "RUN_OUT", playerOutId: "a2", fielderId: "b2" } });
    expect(d.lineup).toEqual({ strikerId: "a1", nonStrikerId: null, bowlerId: "b1" });
    expect(d.balls[0].batsmanId).toBe("a1");
    expect(battingLine(d.balls, "a1")).toMatchObject({ balls: 1, isOut: false });
    expect(battingLine(d.balls, "a2")).toMatchObject({ balls: 0, isOut: true });
  });

  it("run out going for the 2nd run after 1 completed", () => {
    // a1 hits, 1 run completed (they cross), a1 run out at the other end.
    const d = addBall(s, base, { runs: 1, wicket: { kind: "RUN_OUT", playerOutId: "a1", fielderId: "b2" } });
    expect(d.lineup).toEqual({ strikerId: "a2", nonStrikerId: null, bowlerId: "b1" });
    expect(battingLine(d.balls, "a1")).toMatchObject({ runs: 1, isOut: true });
  });

  it("run out on a wide", () => {
    const d = addBall(s, base, { runs: 0, extra: "WIDE", wicket: { kind: "STUMPED", fielderId: "b4" } });
    const inn = currentInnings(replay(s, d.balls));
    expect(inn).toMatchObject({ runs: 1, wickets: 1, legalBalls: 0 });
  });

  it("hit wicket off a wide", () => {
    const d = addBall(s, base, { runs: 0, extra: "WIDE", wicket: { kind: "HIT_WICKET" } });
    const inn = currentInnings(replay(s, d.balls));
    // The wide counts (1 run, not a ball of the over); the batter faced nothing; the bowler gets the wicket.
    expect(inn).toMatchObject({ runs: 1, wickets: 1, legalBalls: 0 });
    expect(battingLine(d.balls, "a1")).toMatchObject({ runs: 0, balls: 0, isOut: true });
    expect(bowlingLine(d.balls, "b1")).toMatchObject({ runs: 1, wickets: 1, balls: 0 });
    expect(d.balls[0].wicket).toMatchObject({ kind: "HIT_WICKET", playerOutId: "a1", fielderId: null });
  });

  it("out players can't be selected", () => {
    const d = addBall(s, base, { runs: 0, wicket: { kind: "BOWLED" } });
    expect(() => selectBatsmen(s, d, ["a1"])).toThrow(ScoringError);
    expect(availableBatsmen(replay(s, d.balls), d.lineup)).toEqual(["a3", "a4"]);
  });

  it("validations", () => {
    expect(() => addBall(s, empty, runs(1))).toThrow("Select players");
    expect(() => addBall(s, base, { runs: 0, wicket: { kind: "CAUGHT", playerOutId: "a2", fielderId: "b2" } })).toThrow("non-striker");
    expect(() => addBall(s, base, { runs: 0, wicket: { kind: "CAUGHT", fielderId: "a3" } })).toThrow("Fielder");
    expect(() => addBall(s, base, { runs: 0, wicket: { kind: "CAUGHT" } })).toThrow("fielder");
    expect(() => selectBowler(s, base, "a3")).toThrow("Bowler");
    expect(() => addBall(s, base, runs(10))).toThrow("Runs");
  });
});

describe("innings and match completion", () => {
  it("all out (4 players, normal mode = 3 wickets) ends the innings", () => {
    const s = setupOf({ overs: 5 });
    let d = start(s, empty, "a1", "a2", "b1");
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    d = selectBatsmen(s, d, ["a3"]);
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    d = selectBatsmen(s, d, ["a4"]);
    d = addBall(s, d, runs(4));
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    const st = replay(s, d.balls);
    expect(st.innings[0]).toMatchObject({ isComplete: true, endReason: "ALL_OUT", runs: 4 });
    expect(st.current).toBe(1);
    expect(st.target).toBe(5);
    expect(d.lineup).toEqual(EMPTY_LINEUP);
    expect(pending(st, d.lineup)).toMatchObject({ batsmenNeeded: 2, bowlerNeeded: true });
    // New innings: team B bats, A bowls.
    expect(() => selectBatsmen(s, d, ["a1", "a2"])).toThrow();
    expect(() => selectBowler(s, d, "b1")).toThrow();
  });

  it("single-player mode: last batsman bats alone until all out", () => {
    const s = setupOf({ size: 3, allowSinglePlayer: true });
    let d = start(s, empty, "a1", "a2", "b1");
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    d = selectBatsmen(s, d, ["a3"]);
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    // a2 alone, on strike.
    expect(d.lineup).toEqual({ strikerId: "a2", nonStrikerId: null, bowlerId: "b1" });
    expect(pending(replay(s, d.balls), d.lineup).canScore).toBe(true);
    d = addBall(s, d, runs(1)); // no partner to swap with
    expect(d.lineup.strikerId).toBe("a2");
    expect(swapStrike(d).lineup.strikerId).toBe("a2");
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    expect(replay(s, d.balls).innings[0].endReason).toBe("ALL_OUT");
  });

  it("single-player mode: lone survivor at non-striker end moves to strike", () => {
    const s = setupOf({ size: 2, allowSinglePlayer: true });
    let d = start(s, empty, "a1", "a2", "b1");
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    expect(d.lineup).toEqual({ strikerId: "a2", nonStrikerId: null, bowlerId: "b1" });
  });

  it("overs complete in the first innings", () => {
    const s = setupOf({ overs: 1 });
    const d = play(s, start(s, empty, "a1", "a2", "b1"), [1, 2, 0, 4, 6, 1].map(runs));
    const st = replay(s, d.balls);
    expect(st.innings[0]).toMatchObject({ endReason: "OVERS", runs: 14 });
    expect(st.target).toBe(15);
    expect(d.lineup).toEqual(EMPTY_LINEUP);
  });

  function firstInnings(s: MatchSetup, r: number[]) {
    return play(s, start(s, empty, "a1", "a2", "b1"), r.map(runs));
  }

  it("chase completed mid-over ends the match immediately", () => {
    const s = setupOf({ overs: 1 });
    let d = firstInnings(s, [1, 1, 1, 1, 1, 1]); // 6
    d = start(s, d, "b1", "b2", "a1");
    d = play(s, d, [runs(6), runs(1)]);
    const st = replay(s, d.balls);
    expect(st.isOver).toBe(true);
    expect(st.result).toEqual({ winner: 1, text: "BT won by 3 wickets (4 balls left)" });
    expect(d.lineup).toEqual(EMPTY_LINEUP);
    expect(() => addBall(s, d, runs(1))).toThrow("Match is over");
  });

  it("chase won with a wide", () => {
    const s = setupOf({ overs: 1 });
    let d = firstInnings(s, [0, 0, 0, 0, 0, 0]);
    d = start(s, d, "b1", "b2", "a1");
    d = addBall(s, d, { runs: 0, extra: "WIDE" });
    expect(replay(s, d.balls).result?.winner).toBe(1);
  });

  it("defended total and tie", () => {
    const s = setupOf({ overs: 1 });
    let d = firstInnings(s, [4, 0, 0, 0, 0, 0]);
    d = start(s, d, "b1", "b2", "a1");
    const lost = play(s, d, [3, 0, 0, 0, 0, 0].map(runs));
    expect(replay(s, lost.balls).result).toEqual({ winner: 0, text: "AT won by 1 runs" });
    const tie = play(s, d, [2, 2, 0, 0, 0, 0].map(runs));
    expect(replay(s, tie.balls).result?.winner).toBe(-1);
  });

  it("second innings all out short of target", () => {
    const s = setupOf({ overs: 5, size: 2 });
    let d = firstInnings(s, [4]);
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } }); // 4 all out (1 wicket for 2 players)
    d = start(s, d, "b1", "b2", "a1");
    d = addBall(s, d, { runs: 0, wicket: { kind: "LBW" } });
    expect(replay(s, d.balls).result?.text).toBe("AT won by 4 runs");
  });
});

describe("super over", () => {
  // 1-over match that ends 4 all: Alpha 4/0, Bravo 4/0.
  const base = setupOf({ overs: 1 });
  function tied(s: MatchSetup) {
    let d = play(s, start(s, empty, "a1", "a2", "b1"), [4, 0, 0, 0, 0, 0].map(runs));
    d = start(s, d, "b1", "b2", "a1");
    return play(s, d, [2, 2, 0, 0, 0, 0].map(runs));
  }
  const withSuperOvers = (n: number): MatchSetup => ({ ...base, superOvers: n });

  it("a tie ends the match unless a super over is chosen", () => {
    const state = replay(base, tied(base).balls);
    expect(state.isOver).toBe(true);
    expect(state.result).toEqual({ winner: -1, text: "Match Tied" });
    expect(canStartSuperOver(state)).toBe(true);
    expect(state.superOvers).toEqual([]);
  });

  it("the side that batted second bats first, for one over and two wickets", () => {
    const s = withSuperOvers(1);
    const d = tied(s);
    const state = replay(s, d.balls);
    expect(state.isOver).toBe(false);
    expect(state.result).toBeNull();
    expect(state.current).toBe(2);
    expect(state.target).toBeNull();
    const inn = currentInnings(state);
    expect(inn).toMatchObject({ index: 2, round: 1, maxBalls: 6, maxWickets: 2 });
    expect(inn.battingTeam.id).toBe("B");
    expect(d.lineup).toEqual(EMPTY_LINEUP);
    expect(pending(state, d.lineup)).toMatchObject({ batsmenNeeded: 2, bowlerNeeded: true });
    // Everyone can bat again in the super over.
    expect(availableBatsmen(state, d.lineup)).toEqual(["b1", "b2", "b3", "b4"]);
  });

  it("is won by the side with more runs in the super over", () => {
    const s = withSuperOvers(1);
    let d = start(s, tied(s), "b1", "b2", "a1");
    d = play(s, d, [6, 0, 0, 0, 0, 0].map(runs));
    let state = replay(s, d.balls);
    expect(state.current).toBe(3);
    expect(state.target).toBe(7);
    expect(isChasing(state)).toBe(true);
    expect(currentInnings(state).battingTeam.id).toBe("A");

    d = start(s, d, "a1", "a2", "b1");
    d = play(s, d, [4, 0, 0, 0, 0, 0].map(runs));
    state = replay(s, d.balls);
    expect(state.isOver).toBe(true);
    expect(state.result).toEqual({
      winner: 1,
      text: "BT won the super over (by 2 runs)",
      superOver: 1,
    });
    // The match innings are untouched; super over balls are kept apart.
    expect(state.innings.map((i) => i.runs)).toEqual([4, 4]);
    expect(allInnings(state).map((i) => i.index)).toEqual([0, 1, 2, 3]);
    expect(matchBalls(d.balls)).toHaveLength(12);
  });

  it("ends after two wickets", () => {
    const s = withSuperOvers(1);
    let d = start(s, tied(s), "b1", "b2", "a1");
    d = addBall(s, d, { runs: 1, wicket: null });
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    d = selectBatsmen(s, d, ["b3"]);
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    const state = replay(s, d.balls);
    expect(state.innings).toHaveLength(2);
    expect(state.superOvers[0][0]).toMatchObject({ runs: 1, wickets: 2, endReason: "ALL_OUT" });
    expect(state.current).toBe(3);
    expect(state.target).toBe(2);
  });

  it("chasing side wins by reaching the target", () => {
    const s = withSuperOvers(1);
    let d = start(s, tied(s), "b1", "b2", "a1");
    d = play(s, d, [1, 0, 0, 0, 0, 0].map(runs));
    d = start(s, d, "a1", "a2", "b1");
    d = addBall(s, d, runs(2));
    const state = replay(s, d.balls);
    expect(state.result).toMatchObject({ winner: 0, text: "AT won the super over (5 balls left)" });
  });

  it("a tied super over can be followed by another, with the order swapped again", () => {
    let s = withSuperOvers(1);
    let d = start(s, tied(s), "b1", "b2", "a1");
    d = play(s, d, [1, 0, 0, 0, 0, 0].map(runs));
    d = start(s, d, "a1", "a2", "b1");
    d = play(s, d, [1, 0, 0, 0, 0, 0].map(runs));
    let state = replay(s, d.balls);
    expect(state.result).toEqual({ winner: -1, text: "Match Tied (super over tied)", superOver: 1 });
    expect(canStartSuperOver(state)).toBe(true);

    s = withSuperOvers(2);
    state = replay(s, d.balls);
    expect(state.current).toBe(4);
    expect(currentInnings(state).battingTeam.id).toBe("A");
    d = start(s, d, "a1", "a2", "b1");
    d = play(s, d, [0, 0, 0, 0, 0, 0].map(runs));
    d = start(s, d, "b1", "b2", "a1");
    d = addBall(s, d, runs(1));
    state = replay(s, d.balls);
    expect(state.result).toEqual({
      winner: 1,
      text: "BT won the 2nd super over (5 balls left)",
      superOver: 2,
    });
  });

  it("is played once its balls exist, even if the choice wasn't passed in (server replay)", () => {
    const s = withSuperOvers(1);
    const d = addBall(s, start(s, tied(s), "b1", "b2", "a1"), runs(1));
    const state = replay(base, d.balls);
    expect(state.isOver).toBe(false);
    expect(state.current).toBe(2);
    expect(currentInnings(state).runs).toBe(1);
  });

  it("undo goes back into the match innings", () => {
    const s = withSuperOvers(1);
    let d = start(s, tied(s), "b1", "b2", "a1");
    d = addBall(s, d, runs(4));
    d = undo(s, d);
    expect(d.lineup).toEqual({ strikerId: "b1", nonStrikerId: "b2", bowlerId: "a1" });
    d = undo(s, d);
    const state = replay(s, d.balls);
    expect(state.current).toBe(1);
    expect(state.superOvers).toEqual([]);
  });
});

describe("retired hurt", () => {
  const s = setupOf({ size: 3 });
  const base = start(s, empty, "a1", "a2", "b1");

  it("is not a wicket or a ball, and the player can come back", () => {
    let d = addBall(s, base, runs(0));
    d = retire(s, d, "a1");
    let st = replay(s, d.balls);
    expect(currentInnings(st)).toMatchObject({ wickets: 0, legalBalls: 1 });
    expect(d.lineup).toEqual({ strikerId: null, nonStrikerId: "a2", bowlerId: "b1" });
    expect(availableBatsmen(st, d.lineup)).toEqual(["a1", "a3"]);
    d = selectBatsmen(s, d, ["a3"]);
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } }); // a3 out
    st = replay(s, d.balls);
    // 3 players, 1 wicket: not all out because a1 can return
    expect(currentInnings(st).isComplete).toBe(false);
    d = selectBatsmen(s, d, ["a1"]);
    expect(d.lineup.strikerId).toBe("a1");
    expect(battingLine(currentInnings(replay(s, d.balls)).balls, "a1").balls).toBe(1);
  });

  it("can be undone", () => {
    const d = retire(s, base, "a2");
    expect(undo(s, d)).toEqual(base);
  });
});

describe("undo", () => {
  it("restores the exact state before every ball, across overs, wickets and innings", () => {
    const s = setupOf({ overs: 2, size: 4 });
    // Deterministic pseudo-random sequence.
    let seed = 7;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed % n);
    const inputs: BallInput[] = [
      runs(0), runs(1), runs(2), runs(3), runs(4), runs(6),
      { runs: 1, extra: "WIDE" }, { runs: 0, extra: "NO_BALL" }, { runs: 2, extra: "BYE" },
      { runs: 0, wicket: { kind: "BOWLED" } }, { runs: 0, wicket: { kind: "CAUGHT", fielderId: "x" } },
    ];

    for (let trial = 0; trial < 200; trial++) {
      let d = empty;
      const history: ScorerData[] = [];
      for (let step = 0; step < 80; step++) {
        const st = replay(s, d.balls);
        if (st.isOver) break;
        const p = pending(st, d.lineup);
        const inn = currentInnings(st);
        if (p.batsmenNeeded) {
          const avail = availableBatsmen(st, d.lineup);
          d = selectBatsmen(s, d, avail.slice(0, p.batsmenNeeded));
          continue;
        }
        if (p.bowlerNeeded) {
          const last = lastOverBowler(st);
          const options = inn.bowlingTeam.playerIds.filter((id) => id !== last);
          d = selectBowler(s, d, options[rnd(options.length)]);
          continue;
        }
        let input = inputs[rnd(inputs.length)];
        if (input.wicket?.kind === "CAUGHT")
          input = { ...input, wicket: { ...input.wicket, fielderId: inn.bowlingTeam.playerIds[0] } };
        if (rnd(10) === 0 && d.lineup.nonStrikerId)
          input = { runs: rnd(3), wicket: { kind: "RUN_OUT", playerOutId: d.lineup.nonStrikerId, fielderId: inn.bowlingTeam.playerIds[1] } };
        history.push(d);
        d = addBall(s, d, input);
      }
      while (history.length) {
        d = undo(s, d);
        expect(d).toEqual(history.pop());
      }
      expect(d.balls).toEqual([]);
    }
  });
});

describe("manual changes", () => {
  const s = setupOf();
  const base = start(s, empty, "a1", "a2", "b1");

  it("replaces batsmen at the crease", () => {
    expect(setBatsmen(s, base, "a3", "a1").lineup).toMatchObject({ strikerId: "a3", nonStrikerId: "a1" });
    expect(() => setBatsmen(s, base, "a1", "a1")).toThrow();
    expect(() => setBatsmen(s, base, "b1", "a1")).toThrow();
  });
});

describe("stats helpers", () => {
  const s = setupOf({ overs: 5, size: 5 });
  const base = start(s, empty, "a1", "a2", "b1");

  it("overs, fall of wickets, hat-tricks, maidens", () => {
    let d = play(s, base, [0, 0, 0, 0, 0, 0].map(runs));
    d = selectBowler(s, d, "b2");
    d = addBall(s, d, { runs: 0, wicket: { kind: "BOWLED" } });
    d = selectBatsmen(s, d, ["a3"]);
    d = addBall(s, d, { runs: 0, extra: "WIDE" });
    d = addBall(s, d, { runs: 0, wicket: { kind: "LBW" } });
    d = selectBatsmen(s, d, ["a4"]);
    d = addBall(s, d, { runs: 0, wicket: { kind: "CAUGHT", fielderId: "b3" } });
    const inn = currentInnings(replay(s, d.balls));
    expect(splitOvers(inn.balls).map((o) => o.length)).toEqual([6, 4]);
    expect(maidens(inn.balls, "b1")).toBe(1);
    expect(hatTricks(inn.balls.filter((b) => b.bowlerId === "b2"))).toBe(1);
    expect(fallOfWickets(inn.balls).map((f) => [f.score, f.legalBalls])).toEqual([[0, 7], [1, 8], [1, 9]]);
    expect(inningsTotals(inn.balls)).toMatchObject({ runs: 1, wickets: 3, legalBalls: 9 });
    expect(oversStr(9)).toBe("1.3");
    expect(oversStr(12, true)).toBe("1.6");
  });
});

describe("changing overs mid-match", () => {
  const s = setupOf({ overs: 5 });
  const base = start(s, empty, "a1", "a2", "b1");
  // One full over, then a wide and a legal ball into the second.
  const d = play(s, base, Array(6).fill(runs(0)));
  const after = play(s, selectBowler(s, d, "b2"), [{ runs: 0, extra: "WIDE" }, runs(1)]);

  it("can't go below the overs already started", () => {
    expect(minOversFor([])).toBe(1);
    expect(minOversFor(d.balls)).toBe(1);
    expect(minOversFor(after.balls)).toBe(2);
  });

  it("ends the innings when overs are cut to what's been bowled", () => {
    expect(replay(s, d.balls).current).toBe(0);
    expect(replay({ ...s, overs: 1 }, d.balls).current).toBe(1);
    expect(replay({ ...s, overs: 1 }, d.balls).target).toBe(1);
  });
});
