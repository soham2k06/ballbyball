import { describe, expect, it } from "vitest";

import { coinAt } from "./coin-toss";

describe("coinAt", () => {
  it.each([true, false])("starts on the first side and lands flat on the winner's (first wins: %s)", (firstWins) => {
    expect(coinAt(0, firstWins)).toEqual({ tilt: 0, height: 0, firstUp: true });
    const landed = coinAt(1, firstWins);
    expect(landed.firstUp).toBe(firstWins);
    expect(landed.tilt).toBeCloseTo(0);
    expect(landed.height).toBeCloseTo(0);
  });

  it("is highest halfway through the flight and never tilts past edge on", () => {
    expect(coinAt(0.41, true).height).toBeCloseTo(1);
    for (let p = 0; p <= 1; p += 0.01) expect(Math.abs(coinAt(p, false).tilt)).toBeLessThanOrEqual(90);
  });

  it("keeps its side while it bounces", () => {
    for (let p = 0.82; p <= 1; p += 0.02) expect(coinAt(p, false).firstUp).toBe(false);
  });
});
