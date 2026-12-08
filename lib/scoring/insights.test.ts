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
    expect(p({ runs: 79, legalBalls: 54, wickets: 2 })).toBeGreaterThan(0.9);
    expect(p({ runs: 50, legalBalls: 54, wickets: 2 })).toBeLessThan(0.01);
  });

  it("drops with wickets and with a rising required rate", () => {
    const mid = { runs: 40, legalBalls: 30 };
    expect(p({ ...mid, wickets: 4 })).toBeLessThan(p({ ...mid, wickets: 1 }));
    expect(p({ runs: 30, legalBalls: 30 })).toBeLessThan(p(mid));
  });

  it("formats as a clamped percentage", () => {
    expect(winPercent(1)).toBe(100);
    expect(winPercent(0)).toBe(0);
    expect(winPercent(0.999)).toBe(99);
    expect(winPercent(0.001)).toBe(1);
  });
});
