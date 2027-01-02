import { describe, expect, it } from "vitest";

import { heldTo, matchSquads, playedFor } from "./squads";
import type { Ball } from "./types";

const ball = (seq: number, innings: number, batsmanId: string, bowlerId: string, more: Partial<Ball> = {}): Ball => ({
  seq, innings, batsmanId, bowlerId, nonStrikerId: null, runs: 1, extra: null, wicket: null, ...more,
});
const balls = [
  ball(0, 0, "a", "x", { nonStrikerId: "b" }),
  ball(1, 0, "a", "x", { wicket: { kind: "CAUGHT", playerOutId: "a", fielderId: "y" } }),
  ball(2, 1, "x", "b"),
];
const sides = (one: string[], two: string[], saved: [string[], string[]] = [[], []]) => [
  { roster: one, saved: saved[0] },
  { roster: two, saved: saved[1] },
];

describe("match squads", () => {
  it("knows who played for which side, super overs included", () => {
    expect(playedFor(balls)).toEqual([["a", "b"], ["x", "y"]]);
    // The side that batted second opens the super over.
    expect(playedFor([ball(0, 2, "x", "a")])).toEqual([["a"], ["x"]]);
  });

  it("keeps someone taken off the team during the match", () => {
    const squads = matchSquads({ sides: sides(["b", "c", "new"], ["x", "y"]), balls, hasEnded: false });
    expect(squads).toEqual([["b", "c", "new", "a"], ["x", "y"]]);
  });

  it("keeps a swapped player on both sides while it's being played", () => {
    const squads = matchSquads({ sides: sides(["b", "c"], ["x", "y", "a"]), balls, hasEnded: false });
    expect(squads).toEqual([["b", "c", "a"], ["x", "y", "a"]]);
  });

  it("puts an old match back as it was played, at the same size", () => {
    const squads = matchSquads({ sides: sides(["b", "c", "new"], ["x", "a"]), balls, hasEnded: true });
    expect(squads).toEqual([["b", "c", "a"], ["x", "y"]]);
  });

  it("leaves an untouched match alone", () => {
    const squads = matchSquads({ sides: sides(["a", "b", "c"], ["x", "y", "z"]), balls, hasEnded: true });
    expect(squads).toEqual([["a", "b", "c"], ["x", "y", "z"]]);
  });

  it("leaves knowingly shared players on both sides", () => {
    const squads = matchSquads({ sides: sides(["a", "b"], ["x", "y", "a"]), balls, hasEnded: true, allowSharedPlayers: true });
    expect(squads[1]).toEqual(["x", "y", "a"]);
  });

  it("goes by the match's own squads over the team's", () => {
    const squads = matchSquads({ sides: sides(["new"], ["new2"], [["a", "b", "c"], ["x", "y"]]), balls, hasEnded: true });
    expect(squads).toEqual([["a", "b", "c"], ["x", "y"]]);
  });

  it("holds whoever has played or is at the crease, each to their own side", () => {
    const lineup = { strikerId: "c", nonStrikerId: null, bowlerId: "z" };
    expect(heldTo(0, balls, lineup, 0)).toEqual(["a", "b", "c"]);
    expect(heldTo(1, balls, lineup, 0)).toEqual(["x", "y", "z"]);
    expect(heldTo(0, balls, lineup, 1)).toEqual(["a", "b", "z"]);
  });
});
