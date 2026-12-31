import { describe, expect, it } from "vitest";

import type { Ball } from "@/lib/scoring";

import {
  HISTORY_VERSION,
  highlightsOf,
  packBalls,
  pairsBefore,
  playerMatchesOf,
  playerStatsOf,
  recordsOf,
  unpackBalls,
  unpackHistory,
  type PackedHistory,
} from ".";

const IDS = ["a1", "a2", "b1", "b2", "new"];
const at = (id: string) => IDS.indexOf(id);
const ball = (seq: number, more: Partial<Ball> = {}): Ball => ({
  seq,
  innings: 0,
  batsmanId: "a1",
  nonStrikerId: "a2",
  bowlerId: "b1",
  runs: 1,
  extra: null,
  wicket: null,
  ...more,
});

const LOG = [
  ball(0, { runs: 6 }),
  ball(1, { extra: "WIDE", runs: 0 }),
  ball(2, { extra: "NO_BALL", nonStrikerId: null }),
  ball(3, { extra: "BYE" }),
  ball(4, { runs: 0, wicket: { kind: "CAUGHT", playerOutId: "a1", fielderId: "b2" } }),
  ball(5, { batsmanId: "a2", runs: 0, wicket: { kind: "BOWLED", playerOutId: "a2", fielderId: null } }),
];

const packed = (days: number[]): PackedHistory => ({
  v: HISTORY_VERSION,
  players: IDS.map((id) => [id, id.toUpperCase()]),
  teams: [
    { id: "A", name: "A", players: [0, 1] },
    { id: "B", name: "B", players: [2, 3] },
  ],
  matches: days.map((day) => ({
    id: `m${day}`,
    name: `Match ${day}`,
    // Late evening on this device's calendar.
    at: new Date(2026, 0, day, 23, 30).getTime(),
    overs: 2,
    ended: false,
    single: false,
    teams: [0, 1],
    balls: packBalls(LOG, at),
  })),
});
const ALL = { matches: "all", date: null };

describe("packed balls", () => {
  it("come back the same, every kind of extra and wicket included", () => {
    const kinds = ["BOWLED", "LBW", "CAUGHT", "CAUGHT_AND_BOWLED", "RUN_OUT", "STUMPED", "HIT_WICKET", "RETIRED_HURT"] as const;
    const log = [
      ...LOG,
      ...kinds.map((kind, i) =>
        ball(LOG.length + i, { innings: 3, wicket: { kind, playerOutId: "a2", fielderId: null } }),
      ),
    ];
    expect(unpackBalls(packBalls(log, at), (i) => IDS[i])).toEqual(log);
  });
});

describe("history", () => {
  const history = unpackHistory(packed([9, 5, 1]));

  it("refuses a shape it doesn't know", () => {
    expect(() => unpackHistory({ ...packed([]), v: 99 })).toThrow(/Reload/);
  });

  it("filters by day on this device, then by latest matches", () => {
    const played = (matches: string | null, date: string | null) =>
      recordsOf(history, { matches, date }).find((r) => r.id === "a1")?.matchesPlayed ?? 0;
    expect(played("all", null)).toBe(3);
    expect(played("2", null)).toBe(2);
    expect(played(null, "2026-01-05")).toBe(1);
    expect(played(null, "2026-01-06")).toBe(0);
    expect(played("1", "2026-01-01..2026-01-05")).toBe(1);
  });

  it("works each answer out once", () => {
    expect(recordsOf(history, ALL)).toBe(recordsOf(history, { ...ALL }));
    expect(highlightsOf(history, ALL, 3)).not.toBe(highlightsOf(history, ALL, 100));
  });

  it("knows players who haven't played, but not strangers", () => {
    expect(playerStatsOf(history, "new")).toMatchObject({ name: "NEW", matchesPlayed: 0 });
    expect(playerMatchesOf(history, "new")).toEqual([]);
    expect(playerStatsOf(history, "nobody")).toBeNull();
  });

  it("leaves the match on screen out of its own head-to-heads", () => {
    const [pair] = pairsBefore(history, "m9", ["a1"]);
    expect(pair).toMatchObject({ batsmanId: "a1", bowlerId: "b1", wickets: 2 });
  });
});
