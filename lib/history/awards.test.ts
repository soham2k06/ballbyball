import { describe, expect, it } from "vitest";

import type { CapPeriod } from "@/lib/cap-period";
import type { Ball } from "@/lib/scoring";

import { HISTORY_VERSION, packBalls, unpackHistory, type PackedHistory } from ".";
import { allAwards } from "./awards";

const IDS = ["a1", "b1", "b2"];
const match = (at: Date, runs: number[], bowlerId = "b1") => ({
  id: `m${+at}`,
  name: "Match",
  at: at.getTime(),
  overs: 2,
  ended: false,
  single: false,
  teams: [0, 1] as [number, number],
  balls: packBalls(
    runs.map((r, seq): Ball => ({ seq, innings: 0, batsmanId: "a1", nonStrikerId: null, bowlerId, runs: r, extra: null, wicket: null })),
    (id) => IDS.indexOf(id),
  ),
});
const wonBy = (id: string, capPeriod: CapPeriod) => {
  const packed: PackedHistory = {
    v: HISTORY_VERSION,
    capPeriod,
    players: IDS.map((p) => [p, p]),
    teams: [
      { id: "A", name: "A", players: [0] },
      { id: "B", name: "B", players: [1, 2] },
    ],
    matches: [
      match(new Date(2027, 0, 1, 9), [6, 6]),
      // The last minutes of December on this device's calendar.
      match(new Date(2026, 11, 31, 23, 50), [4, 0]),
      match(new Date(2026, 10, 2), [0, 0, 1], "b2"),
    ],
  };
  return (allAwards(unpackHistory(packed)).get(id) ?? []).map((a) => `${a.award} ${a.period}`);
};

describe("awards", () => {
  it("go to the best of every month, the one that's on included, newest first", () => {
    const won = wonBy("a1", "MONTH");
    expect(won).toContain("orange Dec '26");
    expect(won).toContain("fours Dec '26");
    expect(won.indexOf("orange Dec '26")).toBeLessThan(won.indexOf("orange Nov '26"));
    expect(won.indexOf("orange Jan '27")).toBeLessThan(won.indexOf("orange Dec '26"));
    expect(won).toContain("sixes Jan '27");
    // Nobody has faced enough balls for a strike rate.
    expect(won.join()).not.toMatch(/striker/);
    expect(wonBy("b2", "MONTH")).toContain("dots Nov '26");
    expect(wonBy("b1", "MONTH")).toContain("dots Dec '26");
  });

  it("follow the period the owner chose", () => {
    expect(wonBy("b2", "YEAR")).toContain("dots 2026");
    expect(wonBy("b1", "YEAR").join()).not.toMatch("dots");
    expect(wonBy("a1", "ALL")).toContain("sixes Overall");
  });
});
