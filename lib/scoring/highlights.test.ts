import { describe, expect, it } from "vitest";

import { replay, resultOf } from "./engine";
import { ballsToReach, buildHighlights, type HighlightMatch } from "./highlights";
import type { Ball, MatchSetup } from "./types";

const setupOf = (a: string[], b: string[], overs = 1): MatchSetup => ({
  overs,
  allowSinglePlayer: false,
  teams: [
    { id: "A", name: "Alpha", playerIds: a },
    { id: "B", name: "Bravo", playerIds: b },
  ],
});

type Spec = Partial<Ball> & { runs: number };

/** A ball log: [batsman, nonStriker, bowler] defaults per innings, overridden per ball. */
function log(innings: Spec[][], players: [string, string, string][]): Ball[] {
  let seq = 0;
  return innings.flatMap((balls, i) =>
    balls.map((b) => ({
      seq: seq++,
      innings: i,
      batsmanId: players[i][0],
      nonStrikerId: players[i][1],
      bowlerId: players[i][2],
      extra: null,
      wicket: null,
      ...b,
    })),
  );
}

function match(id: string, date: string, setup: MatchSetup, balls: Ball[], hasEnded = true): HighlightMatch {
  const state = replay(setup, balls);
  return { id, name: `Match ${id}`, createdAt: date, hasEnded, setup, state, result: resultOf(state, hasEnded) };
}

const six = { runs: 6 };
const dot = { runs: 0 };
const out = (id: string): Spec => ({ runs: 0, wicket: { kind: "BOWLED", playerOutId: id } });

// Alpha a1,a2,a3 vs Bravo b1,b2,b3, one over each.
const AB = setupOf(["a1", "a2", "a3"], ["b1", "b2", "b3"]);
const P: [string, string, string][] = [
  ["a1", "a2", "b1"],
  ["b1", "b2", "a1"],
];

// m1: Alpha 36/0, Bravo 1/2 → Alpha win (bat first).
const m1 = match("1", "2026-01-01", AB, log([[six, six, six, six, six, six], [{ runs: 1 }, out("b1"), { ...out("b2"), batsmanId: "b2", nonStrikerId: "b3" }]], P));
// m2: Alpha 4/0, Bravo chase 5 → Bravo win (chase).
const m2 = match("2", "2026-01-02", AB, log([[{ runs: 4 }, dot, dot, dot, dot, dot], [{ runs: 4 }, { runs: 1 }]], P));
// m3: Alpha 12/0, Bravo 6/0 → Alpha win.
const m3 = match("3", "2026-01-03", AB, log([[six, six, dot, dot, dot, dot], [six, dot, dot, dot, dot, dot]], P));

const name = (id: string) => id.toUpperCase();

describe("buildHighlights", () => {
  const h = buildHighlights([m3, m2, m1], name);

  it("ranks team totals and chases", () => {
    expect(h.highestTotals.map((t) => t.runs)).toEqual([36, 12, 6]);
    expect(h.lowestTotals[0]).toMatchObject({ runs: 1, team: "Bravo" });
    // A successful chase isn't a "low" total.
    expect(h.lowestTotals.map((t) => t.runs)).not.toContain(5);
    expect(h.highestChases).toEqual([expect.objectContaining({ runs: 5, target: 5, team: "Bravo" })]);
  });

  it("ranks chases by the target, not the runs scored", () => {
    // m4: chasing 7, finished on 12 with a six. m5: chasing 10, finished on exactly 10.
    const m4 = match("4", "2026-01-04", AB, log([[six, dot, dot, dot, dot, dot], [six, six]], P));
    const m5 = match("5", "2026-01-05", AB, log([[six, { runs: 3 }, dot, dot, dot, dot], [{ runs: 4 }, six]], P));
    const chases = buildHighlights([m2, m4, m5], name).highestChases;
    expect(chases.map((c) => [c.target, c.runs])).toEqual([
      [10, 10],
      [7, 12],
      [5, 5],
    ]);
  });

  it("lists the highest individual scores", () => {
    expect(h.highestScores.map((s) => [s.playerId, s.runs, s.balls, s.isNotout])).toEqual([
      ["a1", 36, 6, true],
      ["a1", 12, 6, true],
      ["b1", 6, 6, true],
    ]);
  });

  it("counts bat first vs chase results", () => {
    expect(h.batFirst).toEqual({ decided: 3, batFirstWins: 2, chaseWins: 1, ties: 0 });
  });

  it("finds the top partnerships and fastest innings", () => {
    expect(h.partnerships[0]).toMatchObject({ runs: 36, batters: [{ id: "a1", name: "A1" }, { id: "a2" }] });
    expect(h.fastest30).toEqual([expect.objectContaining({ playerId: "a1", balls: 5, finalRuns: 36 })]);
    expect(h.fastest50).toEqual([]);
  });

  it("builds the hall of shame", () => {
    expect(h.shame.expensiveOvers[0]).toMatchObject({ playerId: "b1", runs: 36 });
    expect(h.shame.expensiveOvers[0].balls).toHaveLength(6);
    expect(h.shame.expensiveSpells[0]).toMatchObject({ playerId: "b1", runs: 36, balls: 6 });
    // b2 was out first ball in m1; b1 had scored a run first.
    expect(h.shame.ducks.map((d) => d.playerId)).toContain("b2");
    expect(h.shame.goldenDucks).toEqual([expect.objectContaining({ playerId: "b2", count: 1 })]);
  });

  it("tracks streaks, current ones included", () => {
    // Alpha won m1, lost m2, won m3: longest win streak is 1, so nobody qualifies.
    expect(h.streaks.wins).toEqual([]);
    // a1 scored 36, 4, 12: 20+ only once.
    expect(h.streaks.scores).toEqual([]);
    // a1 bowled in all three, wickets only in m1.
    expect(h.streaks.wickets).toEqual([]);

    const later = match("4", "2026-01-04", AB, log([[six, six, six, six, dot, dot], [out("b1"), { ...out("b2"), batsmanId: "b2", nonStrikerId: "b3" }]], P));
    const h2 = buildHighlights([m1, m2, m3, later], name);
    expect(h2.streaks.wins.find((s) => s.playerId === "a1")).toMatchObject({ length: 2, current: true });
    expect(h2.streaks.wickets).toEqual([]);
  });

  it("measures pair chemistry", () => {
    expect(h.chemistry.batting[0]).toMatchObject({ ids: ["a1", "a2"], stands: 3, runs: 52, best: 36 });
    expect(h.chemistry.winning[0]).toMatchObject({ ids: ["a1", "a2"], played: 3, won: 2 });
    expect(h.chemistry.winning[0].winRate).toBeCloseTo(66.67, 1);
  });

  it("skips innings still in progress", () => {
    const live = match("5", "2026-01-05", AB, log([[six, six]], P), false);
    const hl = buildHighlights([live], name);
    expect(hl.highestTotals).toEqual([]);
    expect(hl.batFirst.decided).toBe(0);
  });

  it("doesn't let a shared player's double appearance break a win streak", () => {
    const shared = setupOf(["a1", "a2", "s"], ["b1", "b2", "s"]);
    const ms = match("s", "2026-01-02", shared, log([[six, dot, dot, dot, dot, dot], [dot, dot, dot, dot, dot, dot]], P));
    const hs = buildHighlights([m1, ms, m3], name);
    expect(hs.streaks.wins.find((s) => s.playerId === "a1")).toMatchObject({ length: 3, current: true });
    expect(hs.streaks.wins.find((s) => s.playerId === "s")).toBeUndefined();
  });
});

describe("ballsToReach", () => {
  it("counts balls faced (no wides) until the mark", () => {
    const balls = log([[six, { runs: 1, extra: "WIDE" }, six, { runs: 4, extra: "NO_BALL" }, six]], P);
    expect(ballsToReach(balls, "a1", 20)).toBe(4);
    expect(ballsToReach(balls, "a1", 30)).toBeNull();
  });
});
