import { describe, expect, it } from "vitest";

import type { RecordBall } from "./career";
import { playerInsights, type InsightMatch } from "./player-insights";
import {
  battingForm,
  boundariesConceded,
  monthlyTotals,
  rankBy,
  rivalLines,
  wicketKinds,
} from "./profile";
import type { Ball } from "./types";

const ball = (b: Partial<RecordBall>): RecordBall => ({
  matchId: "m",
  seq: 0,
  innings: 0,
  batsmanId: "a",
  bowlerId: "b",
  runs: 0,
  extra: null,
  wicket: null,
  ...b,
});

describe("rankBy", () => {
  const players = [
    { id: "a", n: 10 },
    { id: "b", n: 30 },
    { id: "c", n: 10 },
    { id: "d", n: 0 },
  ];
  const rank = (id: string) => rankBy(players, id, (p) => p.n);
  it("shares places and leaves out players with none", () => {
    expect(rank("b")).toEqual({ place: 1, of: 3 });
    expect(rank("a")).toEqual({ place: 2, of: 3 });
    expect(rank("c")).toEqual({ place: 2, of: 3 });
    expect(rank("d")).toBeNull();
    expect(rank("nobody")).toBeNull();
  });
});

it("sums up recent innings, with no average while never out", () => {
  expect(
    battingForm([
      { runs: 20, balls: 10, out: true },
      { runs: 10, balls: 10, out: false },
    ]),
  ).toEqual({
    runs: 30,
    average: 30,
    strikeRate: 150,
  });
  expect(battingForm([{ runs: 5, balls: 4, out: false }]).average).toBeNull();
  expect(battingForm([])).toEqual({ runs: 0, average: null, strikeRate: 0 });
});

it("credits a bowler only with their own wickets", () => {
  const out = (kind: "BOWLED" | "RUN_OUT" | "RETIRED_HURT") =>
    ball({ wicket: { kind, playerOutId: "a" } });
  expect(
    wicketKinds([
      out("BOWLED"),
      out("BOWLED"),
      out("RUN_OUT"),
      out("RETIRED_HURT"),
    ]),
  ).toEqual({ BOWLED: 2 });
});

it("counts boundaries off the bat, not byes", () => {
  expect(
    boundariesConceded([
      ball({ runs: 4 }),
      ball({ runs: 6 }),
      ball({ runs: 4, extra: "BYE" }),
    ]),
  ).toEqual({
    fours: 1,
    sixes: 1,
  });
});

it("adds up battles with each rival, leaving out run-outs at the other end", () => {
  const { bowlers, batters } = rivalLines(
    "a",
    [
      ball({ runs: 4 }),
      ball({ wicket: { kind: "BOWLED", playerOutId: "a" } }),
      ball({
        batsmanId: "x",
        bowlerId: "c",
        wicket: { kind: "RUN_OUT", playerOutId: "a" },
      }),
    ],
    [
      ball({ bowlerId: "a", batsmanId: "x", runs: 6 }),
      ball({ bowlerId: "a", batsmanId: "a", runs: 6 }),
    ],
  );
  expect(bowlers).toHaveLength(1);
  expect(bowlers[0]).toMatchObject({
    id: "b",
    runs: 4,
    balls: 2,
    wickets: 1,
    boundaries: 1,
  });
  expect(batters.map((b) => [b.id, b.runs])).toEqual([["x", 6]]);
});

describe("monthlyTotals", () => {
  const bat = (runs: number, out = true) => ({ runs, balls: 10, out });
  it("groups by month and keeps the months off", () => {
    const months = monthlyTotals([
      { createdAt: new Date(2026, 3, 5), bat: bat(20), bowl: null },
      {
        createdAt: new Date(2026, 1, 9),
        bat: bat(5, false),
        bowl: { runs: 8, balls: 6, wickets: 2 },
      },
      { createdAt: new Date(2026, 1, 2), bat: bat(7), bowl: null },
      { createdAt: new Date(2026, 5, 2), bat: null, bowl: null },
    ]);
    expect(
      months.map((m) => [m.month, m.innings, m.runs, m.outs, m.wickets]),
    ).toEqual([
      ["2026-02", 2, 12, 1, 2],
      ["2026-03", 0, 0, 0, 0],
      ["2026-04", 1, 20, 1, 0],
    ]);
  });
  it("keeps only the latest, across a new year", () => {
    const at = (y: number, m: number) => ({
      createdAt: new Date(y, m, 1),
      bat: bat(1),
      bowl: null,
    });
    expect(
      monthlyTotals([at(2025, 0), at(2026, 0)], 2).map((m) => m.month),
    ).toEqual(["2025-12", "2026-01"]);
    expect(monthlyTotals([])).toEqual([]);
  });
});

describe("playerInsights", () => {
  let seq = 0;
  const b = (
    innings: 0 | 1,
    batsmanId: string,
    nonStrikerId: string | null,
    bowlerId: string,
    runs: number,
    out?: string,
  ) =>
    ({
      seq: seq++,
      innings,
      batsmanId,
      nonStrikerId,
      bowlerId,
      runs,
      extra: null,
      wicket: out ? { kind: "BOWLED", playerOutId: out } : null,
    }) as Ball;
  const over = (
    innings: 0 | 1,
    bat: string,
    non: string,
    bowl: string,
    runs: number,
  ) => Array.from({ length: 6 }, () => b(innings, bat, non, bowl, runs));
  const teams: InsightMatch["setup"]["teams"] = [
    { id: "A", name: "A", playerIds: ["a1", "a2", "a3"] },
    { id: "B", name: "B", playerIds: ["b1", "b2"] },
  ];
  const match: InsightMatch = {
    id: "m1",
    setup: { overs: 3, teams },
    winner: 0,
    balls: [
      ...over(0, "a1", "a2", "b1", 1),
      ...over(0, "a1", "a2", "b2", 2),
      b(0, "a2", "a1", "b1", 0, "a2"),
      b(0, "a1", "a3", "b1", 4),
      ...over(1, "b1", "b2", "a1", 1),
    ],
  };

  it("finds partners, phases and batting first against chasing", () => {
    const a1 = playerInsights("a1", [match]);
    expect(a1.partners).toEqual([
      {
        id: "a2",
        stands: 1,
        runs: 18,
        balls: 13,
        best: { runs: 18, unbroken: false },
      },
      {
        id: "a3",
        stands: 1,
        runs: 4,
        balls: 1,
        best: { runs: 4, unbroken: true },
      },
    ]);
    expect(
      a1.phases.map((p) => [p.name, p.batting.runs, p.bowling.runs]),
    ).toEqual([
      ["Opening", 6, 6],
      ["Middle", 12, 0],
      ["Final", 4, 0],
    ]);
    expect(a1.situations[0]).toMatchObject({
      decided: 1,
      won: 1,
      batting: { innings: 1, runs: 22, average: null },
    });
    expect(a1.situations[1]).toMatchObject({
      decided: 0,
      batting: { innings: 0 },
      bowling: { balls: 0 },
    });

    const b1 = playerInsights("b1", [match]);
    expect(b1.situations[1]).toMatchObject({
      decided: 1,
      won: 0,
      batting: { runs: 6 },
      bowling: { wickets: 1 },
    });
  });

  it("counts a player on both teams once for each side", () => {
    const shared = {
      ...match,
      setup: {
        overs: 3,
        teams: [teams[0], { ...teams[1], playerIds: ["b1", "b2", "a1"] }],
      },
    };
    const { situations } = playerInsights("a1", [shared as InsightMatch]);
    expect(situations.map((s) => [s.decided, s.won])).toEqual([
      [1, 1],
      [1, 0],
    ]);
    expect(situations[0].batting.runs).toBe(22);
    expect(situations[1].batting.runs).toBe(0);
  });
});
