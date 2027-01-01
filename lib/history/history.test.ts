import { describe, expect, it } from "vitest";

import type { Ball } from "@/lib/scoring";

import {
  bestsAtTheTime,
  bestsToBeat,
  HISTORY_VERSION,
  highlightsOf,
  packBalls,
  pairsBefore,
  playerMatchesOf,
  playerStatsOf,
  recordsOf,
  rivalriesOf,
  teamRecordsOf,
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

  it("adds up who faced whom over the matches that count, latest ball first", () => {
    const pair = (matches: string) =>
      rivalriesOf(history, { matches, date: null }).find((r) => r.batsmanId === "a1" && r.bowlerId === "b1");
    expect(pair("all")).toMatchObject({ batsman: "A1", bowler: "B1", matches: 3, wickets: 3 });
    expect(pair("1")).toMatchObject({ matches: 1, wickets: 1 });
    expect(pair("all")!.recentBalls[0].wicket?.kind).toBe("CAUGHT");
  });

  it("leaves the match on screen out of its own head-to-heads", () => {
    const [pair] = pairsBefore(history, "m9", ["a1"]);
    expect(pair).toMatchObject({ batsmanId: "a1", bowlerId: "b1", wickets: 2 });
  });

  it("counts only the owner's period, but personal bests from every match", () => {
    const now = new Date();
    const monthsAgo = (n: number) => new Date(now.getFullYear(), now.getMonth() - n, 1, 12).getTime();
    const p = packed([3, 2, 1]);
    p.capPeriod = "MONTH";
    p.matches.forEach((m, i) => Object.assign(m, { at: monthsAgo(i), ended: true }));
    const h = unpackHistory(p);
    expect(pairsBefore(h, "new", ["a1"])[0].wickets).toBe(1);
    expect(pairsBefore(h, "m3", ["a1"])).toEqual([]);
    expect(bestsToBeat(h, "new").highestScore).toMatchObject({ playerId: "a1" });
    // The only match this month is the one on screen.
    expect(bestsToBeat(h, "m3").highestScore).toBeNull();
    expect(bestsToBeat(h, "m3").playerScore.get("a1")).toBeGreaterThan(0);
    // An older match is held against its own month.
    expect(bestsAtTheTime(h, "m2").highestScore).toBeNull();
    expect(bestsAtTheTime(h, "m2").playerScore.get("a1")).toBeGreaterThan(0);
    expect(teamRecordsOf(h).get("A")?.played).toBe(1);
    const all = unpackHistory({ ...p, capPeriod: "ALL" });
    expect(teamRecordsOf(all).get("A")?.played).toBe(3);
    expect(bestsAtTheTime(all, "m2").highestScore).toMatchObject({ playerId: "a1" });
  });
});
