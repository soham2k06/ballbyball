import { describe, expect, it } from "vitest";

import { replay, type Ball, type MatchSetup } from "@/lib/scoring";

import { matchAwards } from "./performance";

const setup: MatchSetup = {
  overs: 1,
  allowSinglePlayer: false,
  teams: [
    { id: "A", name: "Alpha", playerIds: ["a1", "a2", "a3"] },
    { id: "B", name: "Bravo", playerIds: ["b1", "b2", "b3"] },
  ],
};
const match = {
  teams: setup.teams.map((t) => ({
    name: t.name,
    players: t.playerIds.map((id) => ({ id, name: id })),
  })),
};

/** One over each: `first` is a1 facing b3, `second` is b1 facing a2. */
function awardsFor(
  first: number[],
  second: number[],
  firstExtra: Ball["extra"] = null,
) {
  const over = (
    innings: number,
    runs: number[],
    batsmanId: string,
    nonStrikerId: string,
    bowlerId: string,
    extra: Ball["extra"] = null,
  ) =>
    runs.map((r, i) => ({
      seq: innings * 6 + i,
      innings,
      batsmanId,
      nonStrikerId,
      bowlerId,
      runs: r,
      extra,
      wicket: null,
    }));
  const balls = [
    ...over(0, first, "a1", "a2", "b3", firstExtra),
    ...over(1, second, "b1", "b2", "a2"),
  ] as Ball[];
  const state = replay(setup, balls);
  expect(state.result).not.toBeNull();
  return { ...matchAwards(match, state, state.result!), result: state.result! };
}

describe("matchAwards", () => {
  it("ranks everyone, best first, and picks the fighter from the losing side", () => {
    const { ranking, potm, fighter, result } = awardsFor(
      [6, 6, 6, 6, 6, 6],
      [1, 1, 1, 1, 1, 1],
    );
    expect(result.winner).toBe(0);
    const points = ranking.map((p) => p.points ?? 0);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    expect(potm).toBe(ranking[0]);
    expect(potm?.playerId).toBe("a1");
    expect(fighter?.team).toBe("Bravo");
    expect(fighter).toBe(ranking.find((p) => p.team === "Bravo"));
  });

  it("gives the fighter to the next best loser when a loser is player of the match", () => {
    // Alpha win on byes alone; b1 hits everything for Bravo and falls one short.
    const { ranking, potm, fighter, result } = awardsFor(
      [6, 6, 6, 6, 6, 6],
      [6, 6, 6, 6, 6, 5],
      "BYE",
    );
    expect(result.winner).toBe(0);
    expect(potm).toMatchObject({ playerId: "b1", team: "Bravo" });
    expect(fighter).toMatchObject({ playerId: "b3", team: "Bravo" });
    expect(ranking.map((p) => p.playerId)).toContain("b3");
  });

  it("has no fighter in a tie", () => {
    const { ranking, potm, fighter, result } = awardsFor(
      [1, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0, 0],
    );
    expect(result.winner).toBe(-1);
    expect(ranking.length).toBeGreaterThan(0);
    expect(potm).not.toBeNull();
    expect(fighter).toBeNull();
  });
});
