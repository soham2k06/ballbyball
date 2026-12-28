import { describe, expect, it } from "vitest";

import {
  bestEconomy,
  economyMinBalls,
  economyRanking,
  strikerMinBalls,
  strikerRanking,
  superStriker,
  careerBatting,
  careerBowling,
  careerFielding,
  hasBatted,
  type RecordBall,
} from "./career";
import { dismissalParts, dismissalText, battingOrder } from "./format";
import { buildRivalries, dominance } from "./rivalry";

let seq = 0;
const ball = (b: Partial<RecordBall> & { matchId: string }): RecordBall => ({
  seq: seq++,
  innings: 0,
  batsmanId: "x",
  bowlerId: "y",
  runs: 0,
  extra: null,
  wicket: null,
  ...b,
});
const out = (matchId: string, playerOutId: string, kind: NonNullable<RecordBall["wicket"]>["kind"] = "BOWLED", extra: Partial<RecordBall> = {}) =>
  ball({ matchId, batsmanId: playerOutId, wicket: { kind, playerOutId, fielderId: null }, ...extra });

describe("careerBatting", () => {
  it("picks the faster innings when two highest scores tie", () => {
    const balls: RecordBall[] = [
      // m1: 12 off 4
      ...[1, 1, 4, 6].map((r) => ball({ matchId: "m1", runs: r })),
      // m2: 12 off 2
      ...[6, 6].map((r) => ball({ matchId: "m2", runs: r })),
      // m3: 12 off 3
      ...[6, 0, 6].map((r) => ball({ matchId: "m3", runs: r })),
    ];
    expect(careerBatting("x", balls).highest).toEqual({ runs: 12, balls: 2, isNotout: true });
  });

  it("aggregates innings, outs, milestones and highest score", () => {
    const balls: RecordBall[] = [
      // m1: 32 off 6, out
      ...[6, 6, 6, 6, 4, 4].map((r) => ball({ matchId: "m1", runs: r })),
      out("m1", "x"),
      // m2: 0 off 1, out (duck)
      out("m2", "x"),
      // m3: 55* off 10
      ...[6, 6, 6, 6, 6, 6, 6, 6, 6, 1].map((r) => ball({ matchId: "m3", runs: r })),
      // m4: wide faced doesn't count as a ball; batsman gets none of the wide runs
      ball({ matchId: "m4", runs: 2, extra: "WIDE" }),
      ball({ matchId: "m4", runs: 1 }),
    ];
    const c = careerBatting("x", balls);
    expect(c.runs).toBe(32 + 0 + 55 + 1);
    expect(c.balls).toBe(7 + 1 + 10 + 1);
    expect(c.innings).toBe(4);
    expect(c.outs).toBe(2);
    expect(c.notOuts).toBe(2);
    expect(c.ducks).toBe(1);
    expect(c.thirties).toBe(1);
    expect(c.fifties).toBe(1);
    expect(c.highest).toEqual({ runs: 55, balls: 10, isNotout: true });
    expect(c.average).toBe(88 / 2);
    expect(c.fours).toBe(2);
    expect(c.sixes).toBe(4 + 9);
  });

  it("counts the non-striker being run out as their dismissal", () => {
    const balls = [
      ball({ matchId: "m1", batsmanId: "x", runs: 4 }),
      ball({ matchId: "m1", batsmanId: "z", runs: 1, wicket: { kind: "RUN_OUT", playerOutId: "x", fielderId: "f" } }),
    ];
    const c = careerBatting("x", balls);
    expect(c.outs).toBe(1);
    expect(c.runs).toBe(4);
    expect(c.balls).toBe(1);
  });

  it("retired hurt is not an out", () => {
    const balls = [
      ball({ matchId: "m1", batsmanId: "x", runs: 4 }),
      ball({ matchId: "m1", batsmanId: "x", wicket: { kind: "RETIRED_HURT", playerOutId: "x" } }),
    ];
    const c = careerBatting("x", balls);
    expect(c.outs).toBe(0);
    expect(c.balls).toBe(1);
    expect(c.notOuts).toBe(1);
  });
});

describe("careerBowling", () => {
  it("figures, hauls, best spell and hat-tricks", () => {
    const m1 = [
      out("m1", "a", "BOWLED", { bowlerId: "y" }),
      out("m1", "b", "CAUGHT", { bowlerId: "y", wicket: { kind: "CAUGHT", playerOutId: "b", fielderId: "f" } }),
      out("m1", "c", "LBW", { bowlerId: "y" }),
      ball({ matchId: "m1", bowlerId: "y", runs: 4 }),
      ball({ matchId: "m1", bowlerId: "y", runs: 1, extra: "WIDE" }),
      ball({ matchId: "m1", bowlerId: "y", runs: 2, extra: "BYE" }),
    ];
    const m2 = [
      ball({ matchId: "m2", bowlerId: "y", runs: 6 }),
      out("m2", "d", "RUN_OUT", { bowlerId: "y", wicket: { kind: "RUN_OUT", playerOutId: "d", fielderId: "f" } }),
    ];
    const c = careerBowling("y", [...m1, ...m2]);
    expect(c.wickets).toBe(3); // run out not credited
    expect(c.balls).toBe(5 + 2);
    expect(c.runs).toBe(4 + 2 + 6); // wide (1 + 1 run) charged, byes not
    expect(c.threeHauls).toBe(1);
    expect(c.hatTricks).toBe(1);
    expect(c.bestSpell).toEqual({ wickets: 3, runs: 6, balls: 5 });
    expect(c.dots).toBe(3 + 1 + 1); // 3 wickets + bye ball (nothing to bowler) + run-out ball
  });
});

describe("careerFielding", () => {
  it("credits catches (incl. caught & bowled), run outs and stumpings", () => {
    const balls = [
      ball({ matchId: "m", wicket: { kind: "CAUGHT", playerOutId: "a", fielderId: "f" } }),
      ball({ matchId: "m", bowlerId: "f", wicket: { kind: "CAUGHT_AND_BOWLED", playerOutId: "b" } }),
      ball({ matchId: "m", wicket: { kind: "RUN_OUT", playerOutId: "c", fielderId: "f" } }),
      ball({ matchId: "m", wicket: { kind: "STUMPED", playerOutId: "d", fielderId: "f" } }),
      ball({ matchId: "m", wicket: { kind: "BOWLED", playerOutId: "e", fielderId: "f" } }), // stray fielder ignored
    ];
    expect(careerFielding("f", balls)).toEqual({ catches: 2, runOuts: 1, stumpings: 1 });
  });
});

describe("hasBatted", () => {
  it("is true for strikers and dismissed non-strikers, false for retired-only", () => {
    expect(hasBatted("x", [{ batsmanId: "x", wicket: null }])).toBe(true);
    expect(hasBatted("x", [{ batsmanId: "z", wicket: { kind: "RUN_OUT", playerOutId: "x" } }])).toBe(true);
    expect(hasBatted("x", [{ batsmanId: "x", wicket: { kind: "RETIRED_HURT", playerOutId: "x" } }])).toBe(false);
  });
});

describe("format", () => {
  it("dismissal text", () => {
    expect(dismissalText("CAUGHT", "Amit", "Rahul")).toBe("c Rahul b Amit");
    expect(dismissalText("CAUGHT_AND_BOWLED", "Amit")).toBe("c & b Amit");
    expect(dismissalText("RUN_OUT", "Amit", "Rahul")).toBe("run out (Rahul)");
    expect(dismissalText("STUMPED", "Amit", "Keeper")).toBe("st Keeper b Amit");
    expect(dismissalText("LBW", "Amit")).toBe("lbw b Amit");
    expect(dismissalText("CAUGHT", "Amit")).toBe("c ? b Amit");
    expect(dismissalText("RUN_OUT", "Amit")).toBe("run out");
    expect(dismissalParts("CAUGHT", true)).toEqual(["c ", { who: "fielder" }, " b ", { who: "bowler" }]);
  });

  it("batting order follows first appearance", () => {
    expect(
      battingOrder([
        { batsmanId: "a", nonStrikerId: "b" },
        { batsmanId: "b", nonStrikerId: "a", wicket: { playerOutId: "a" } },
        { batsmanId: "c", nonStrikerId: "b" },
      ]),
    ).toEqual(["a", "b", "c"]);
  });
});

describe("rivalries", () => {
  it("groups by pair, skips retirements and sorts by weight", () => {
    const r = buildRivalries(
      [
        { matchId: "m1", batsmanId: "a", bowlerId: "b", runs: 4, extra: null, wicket: null },
        { matchId: "m2", batsmanId: "a", bowlerId: "b", runs: 0, extra: null, wicket: { kind: "BOWLED", playerOutId: "a" } },
        { matchId: "m2", batsmanId: "c", bowlerId: "b", runs: 1, extra: null, wicket: null },
        { matchId: "m2", batsmanId: "c", bowlerId: "b", runs: 0, extra: null, wicket: { kind: "RETIRED_HURT", playerOutId: "c" } },
      ],
      (id) => id.toUpperCase(),
    );
    expect(r.map((x) => `${x.batsman}-${x.bowler}`)).toEqual(["A-B", "C-B"]);
    expect(r[0]).toMatchObject({ runs: 4, balls: 2, wickets: 1, boundaries: 1, matches: 2 });
    expect(r[1].balls).toBe(1);
  });

  it("dominance never divides by zero", () => {
    expect(dominance({ runs: 0, balls: 1, wickets: 0, dots: 0, boundaries: 0, strikeRate: 0 })).toEqual([50, 50]);
  });
});

describe("superStriker", () => {
  it("needs 20 balls and a quarter of the busiest batter's balls", () => {
    const cameo = { id: "cameo", runs: 12, balls: 2 };
    const fast = { id: "fast", runs: 60, balls: 30 };
    const steady = { id: "steady", runs: 150, balls: 120 };
    // 25% of 120 is 30: fast just qualifies, the cameo doesn't.
    expect(superStriker([cameo, fast, steady])?.id).toBe("fast");
    // Now 25% of 200 is 50, so fast drops out.
    expect(superStriker([cameo, fast, { ...steady, balls: 200 }])?.id).toBe("steady");
  });

  it("uses the 20-ball floor early on, and returns null when nobody qualifies", () => {
    expect(superStriker([{ runs: 30, balls: 19 }, { runs: 10, balls: 12 }])).toBeNull();
    expect(superStriker([{ runs: 30, balls: 20 }, { runs: 10, balls: 12 }])).toEqual({ runs: 30, balls: 20 });
  });
});

describe("bestEconomy", () => {
  it("needs 24 balls and a quarter of the busiest bowler's balls", () => {
    const oneOver = { id: "oneOver", runs: 0, balls: 6 };
    const tight = { id: "tight", runs: 30, balls: 30 };
    const workhorse = { id: "workhorse", runs: 150, balls: 120 };
    // 25% of 120 is 30: tight just qualifies, a single maiden doesn't.
    expect(bestEconomy([oneOver, tight, workhorse])?.id).toBe("tight");
    expect(bestEconomy([oneOver, tight, { ...workhorse, balls: 200 }])?.id).toBe("workhorse");
  });

  it("returns null when nobody has bowled 4 overs", () => {
    expect(bestEconomy([{ runs: 10, balls: 23 }])).toBeNull();
  });
});

describe("strikerRanking / economyRanking", () => {
  it("lists every qualifier in order, with the bar the leaderboard shows", () => {
    const batters = [
      { id: "cameo", runs: 12, balls: 2 },
      { id: "fast", runs: 60, balls: 30 },
      { id: "steady", runs: 150, balls: 120 },
      { id: "slow", runs: 30, balls: 40 },
    ];
    expect(strikerMinBalls(batters)).toBe(30);
    expect(strikerRanking(batters).map((b) => b.id)).toEqual(["fast", "steady", "slow"]);
    expect(superStriker(batters)?.id).toBe("fast");

    const bowlers = [
      { id: "tight", runs: 30, balls: 30 },
      { id: "workhorse", runs: 150, balls: 120 },
      { id: "leaky", runs: 60, balls: 30 },
      { id: "oneOver", runs: 0, balls: 6 },
    ];
    expect(economyMinBalls(bowlers)).toBe(30);
    expect(economyRanking(bowlers).map((b) => b.id)).toEqual(["tight", "workhorse", "leaky"]);
  });
});

describe("qualifying bars", () => {
  it("rounds the striker bar to 5 balls and the economy bar to whole overs", () => {
    // 25% of 150 is 37.5 → 40 balls; 25% of 138 is 34.5 → 35.
    expect(strikerMinBalls([{ balls: 150 }])).toBe(40);
    expect(strikerMinBalls([{ balls: 138 }])).toBe(35);
    expect(strikerMinBalls([{ balls: 30 }])).toBe(20);
    // 25% of 130 is 32.5 balls → 5 overs; 25% of 160 is 40 → 7 overs.
    expect(economyMinBalls([{ balls: 130 }])).toBe(30);
    expect(economyMinBalls([{ balls: 160 }])).toBe(42);
    expect(economyMinBalls([{ balls: 60 }])).toBe(24);
  });
});
