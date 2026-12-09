import { describe, expect, it } from "vitest";

import { chaseWinProbability, winPercent, type ChaseSituation } from "./win-probability";

describe("chaseWinProbability", () => {
  const base: ChaseSituation = { target: 80, runs: 0, wickets: 0, legalBalls: 0, maxBalls: 60, maxWickets: 5 };
  const p = (s: Partial<ChaseSituation>) => chaseWinProbability({ ...base, ...s });

  it("is roughly a coin toss at the start of the chase", () => {
    expect(p({})).toBeGreaterThan(0.45);
    expect(p({})).toBeLessThan(0.6);
  });

  it("is decided once the target is reached or resources run out", () => {
    expect(p({ runs: 80 })).toBe(1);
    expect(p({ runs: 70, legalBalls: 60 })).toBe(0);
    expect(p({ runs: 70, wickets: 5 })).toBe(0);
    expect(p({ runs: 79, legalBalls: 60 })).toBe(0.5); // tie
  });

  it("favours easy and punishes impossible equations", () => {
    expect(p({ runs: 79, legalBalls: 54, wickets: 2 })).toBeGreaterThan(0.85); // dots are common: 1 off 6 isn't a lock
    expect(p({ runs: 50, legalBalls: 54, wickets: 2 })).toBeLessThan(0.01);
  });

  it("drops with wickets and with a rising required rate", () => {
    const mid = { runs: 40, legalBalls: 30 };
    expect(p({ ...mid, wickets: 4 })).toBeLessThan(p({ ...mid, wickets: 1 }));
    expect(p({ runs: 30, legalBalls: 30 })).toBeLessThan(p(mid));
  });

  it("reads a big target as hard and a small one as easy from the first ball", () => {
    const start = (target: number, overs: number) =>
      chaseWinProbability({ target, runs: 0, wickets: 0, legalBalls: 0, maxBalls: overs * 6, maxWickets: 6 });
    expect(start(115, 10)).toBeGreaterThan(0.3);
    expect(start(115, 10)).toBeLessThan(0.42);
    expect(start(70, 12)).toBeGreaterThan(0.6);
    expect(start(70, 12)).toBeLessThan(0.72);
  });

  // Situations from real 10–12 over matches that the old model got badly wrong.
  it("keeps a chase alive with wickets in hand, even behind the rate", () => {
    const tenOvers = { target: 69, maxBalls: 60, maxWickets: 6 };
    // 30/0 after 6, needing 39 off 24 (lost by 1 run): was 10%.
    expect(p({ ...tenOvers, runs: 30, legalBalls: 36 })).toBeGreaterThan(0.12);
    // 52/1 after 8, needing 17 off 12: was 33%.
    expect(p({ ...tenOvers, runs: 52, wickets: 1, legalBalls: 48 })).toBeGreaterThan(0.35);
  });

  it("doesn't write off a chase that slips a little behind late on", () => {
    // 58/3 after 8 of 12, needing 32 off 24 (won with 2 balls left): was 26%.
    expect(p({ target: 90, maxBalls: 72, maxWickets: 6, runs: 58, wickets: 3, legalBalls: 48 })).toBeGreaterThan(0.33);
  });

  it("still writes off a hopeless chase", () => {
    // 37/3 after 6, needing 78 off 24.
    expect(p({ target: 115, maxBalls: 60, maxWickets: 7, runs: 37, wickets: 3, legalBalls: 36 })).toBeLessThan(0.05);
  });

  it("formats as a clamped percentage", () => {
    expect(winPercent(1)).toBe(100);
    expect(winPercent(0)).toBe(0);
    expect(winPercent(0.999)).toBe(99);
    expect(winPercent(0.001)).toBe(1);
  });
});
