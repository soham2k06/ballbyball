import { describe, expect, it } from "vitest";

import { partnerships } from "./stats";
import type { Ball } from "./types";

let seq = 0;
const ball = (b: Partial<Ball>): Ball => ({
  seq: seq++,
  innings: 0,
  batsmanId: "a",
  nonStrikerId: "b",
  bowlerId: "z",
  runs: 0,
  extra: null,
  wicket: null,
  ...b,
});

describe("partnerships", () => {
  it("splits stands on wickets and credits each batter and the extras", () => {
    const balls = [
      ball({ runs: 4 }),
      ball({ runs: 1 }),
      ball({ batsmanId: "b", nonStrikerId: "a", runs: 2, extra: "WIDE" }),
      ball({ batsmanId: "b", nonStrikerId: "a", runs: 6 }),
      ball({ batsmanId: "b", nonStrikerId: "a", runs: 1, extra: "NO_BALL" }),
      ball({ batsmanId: "b", nonStrikerId: "a", wicket: { kind: "BOWLED", playerOutId: "b", fielderId: null } }),
      // c comes in at the non-striker's end; a (in earlier) is listed first
      ball({ batsmanId: "a", nonStrikerId: "c", runs: 2 }),
      ball({ batsmanId: "c", nonStrikerId: "a", runs: 3, extra: "BYE" }),
    ];
    const [first, second] = partnerships(balls);

    expect(first).toMatchObject({ wicketNo: 1, runs: 16, balls: 4, extras: 4, unbroken: false });
    expect(first.batters).toEqual([
      { id: "a", runs: 5, balls: 2 },
      { id: "b", runs: 7, balls: 3 },
    ]);
    expect(second).toMatchObject({ wicketNo: 2, runs: 5, balls: 2, extras: 3, unbroken: true });
    expect(second.batters).toEqual([
      { id: "a", runs: 2, balls: 1 },
      { id: "c", runs: 0, balls: 1 },
    ]);
  });

  it("ends a stand on retirement without counting it as a wicket", () => {
    const balls = [
      ball({ runs: 1 }),
      ball({ batsmanId: "b", nonStrikerId: "a", wicket: { kind: "RETIRED_HURT", playerOutId: "b", fielderId: null } }),
      ball({ batsmanId: "c", nonStrikerId: "a", runs: 4 }),
    ];
    const ps = partnerships(balls);
    expect(ps.map((p) => [p.wicketNo, p.runs, p.unbroken])).toEqual([
      [1, 1, false],
      [1, 4, true],
    ]);
  });

  it("builds pairs from legacy balls with no non-striker", () => {
    const balls = [
      ball({ nonStrikerId: null, runs: 1 }),
      ball({ batsmanId: "b", nonStrikerId: null, runs: 2 }),
      ball({ nonStrikerId: null, runs: 1 }),
    ];
    const ps = partnerships(balls);
    expect(ps).toHaveLength(1);
    expect(ps[0].batters).toEqual([
      { id: "a", runs: 2, balls: 2 },
      { id: "b", runs: 2, balls: 1 },
    ]);
  });
});
