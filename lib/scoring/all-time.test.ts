import { describe, expect, it } from "vitest";

import { allTimeBests, allTimeMilestones } from "./all-time";
import type { RecordBall } from "./career";
import { projectedScores, scoreAtStage } from "./projection";
import type { Ball } from "./types";

let seq = 0;
const rb = (matchId: string, batsmanId: string, bowlerId: string, runs: number, out = false, innings = 0): RecordBall => ({
  matchId,
  seq: seq++,
  innings,
  batsmanId,
  bowlerId,
  runs,
  extra: null,
  wicket: out ? { kind: "BOWLED", playerOutId: batsmanId, fielderId: null } : null,
});

function records(balls: RecordBall[]) {
  const ids = new Set(balls.flatMap((b) => [b.batsmanId, b.bowlerId]));
  return [...ids].map((id) => ({
    id,
    batBalls: balls.filter((b) => b.batsmanId === id),
    bowlBalls: balls.filter((b) => b.bowlerId === id),
  }));
}

// History: rahul has 6 sixes and a top score of 36; amit took 3/0; dev's over went for 36.
const history = [
  ...Array.from({ length: 6 }, () => rb("old", "rahul", "dev", 6)),
  rb("old", "priya", "amit", 4),
  rb("old", "priya", "amit", 0, true),
  rb("old", "sam", "amit", 0, true),
  rb("old", "neel", "amit", 0, true),
  // Saved balls of the live match, which must be ignored.
  ...Array.from({ length: 10 }, () => rb("live", "zed", "dev", 6)),
];
const bests = allTimeBests(records(history), "live");

/** A live match log; each entry is [batsman, bowler, runs, out?]. */
function live(entries: [string, string, number, boolean?][]): Ball[] {
  return entries.map(([batsmanId, bowlerId, runs, out], i) => ({
    seq: i,
    innings: 0,
    batsmanId,
    bowlerId,
    runs,
    extra: null,
    wicket: out ? { kind: "BOWLED", playerOutId: batsmanId, fielderId: null } : null,
  }));
}
const kinds = (balls: Ball[]) => allTimeMilestones(bests, balls, (id) => id).map((m) => m.kind);

describe("allTimeBests", () => {
  it("reads bests from history, leaving the live match out", () => {
    expect(bests.sixes.get("rahul")).toBe(6);
    expect(bests.sixes.has("zed")).toBe(false);
    expect(bests.highestScore).toEqual({ playerId: "rahul", runs: 36 });
    expect(bests.bestFigures).toEqual({ playerId: "amit", wickets: 3, runs: 4 });
    expect(bests.expensiveOver).toEqual({ playerId: "dev", runs: 36 });
  });

  it("splits a bowler's back-to-back overs", () => {
    const solo = Array.from({ length: 12 }, (_, i) => rb("m", "x", "solo", i < 6 ? 1 : 2));
    expect(allTimeBests(records(solo)).expensiveOver).toEqual({ playerId: "solo", runs: 12 });
  });
});

describe("allTimeMilestones", () => {
  it("teases a batter closing in on the sixes record, then announces it", () => {
    const sixes = (n: number) => Array.from({ length: n }, () => ["priya", "x", 6] as [string, string, number]);
    expect(kinds(live(sixes(3)))).toContain("sixes-record-near");
    expect(kinds(live(sixes(6)))).toContain("sixes-record-level");
    expect(kinds(live(sixes(7)))).toContain("sixes-record");
    expect(kinds(live(sixes(8)))).not.toContain("sixes-record");
  });

  it("announces a new highest score once, as it is passed", () => {
    const sixes = (n: number) => live(Array.from({ length: n }, () => ["sam", "x", 6] as [string, string, number]));
    expect(kinds(sixes(6))).not.toContain("record-score"); // equalling 36 isn't a record
    expect(kinds(sixes(7))).toContain("record-score");
    expect(kinds(sixes(8))).not.toContain("record-score");
  });

  it("announces the best figures when beaten", () => {
    const w = (id: string): [string, string, number, boolean] => [id, "kim", 0, true];
    expect(kinds(live([w("a"), w("b")]))).not.toContain("record-figures");
    expect(kinds(live([w("a"), w("b"), w("c")]))).toContain("record-figures"); // 3/0 beats 3/4
    expect(kinds(live([w("a"), w("b"), w("c"), w("d")]))).not.toContain("record-figures");
  });

  it("announces the most expensive over", () => {
    const over = (runs: number[]) => live(runs.map((r) => ["sam", "kim", r] as [string, string, number]));
    expect(kinds(over([6, 6, 6, 6, 6, 6]))).not.toContain("record-over"); // equalling 36
    const withWide = over([6, 6, 6, 6, 6, 6, 6]);
    withWide.splice(4, 0, { ...withWide[0], runs: 0, extra: "WIDE" });
    withWide.forEach((b, i) => (b.seq = i));
    expect(kinds(withWide.slice(0, 6))).not.toContain("record-over"); // 31 so far
    expect(kinds(withWide.slice(0, 7))).toContain("record-over"); // 37
    expect(kinds(withWide)).not.toContain("record-over"); // new over
  });
});

describe("personal bests", () => {
  // priya's best is 4 (from history); amit's best figures are 3/4.
  it("announces a batter passing their own best, once", () => {
    const runs = (n: number) => live(Array.from({ length: n }, () => ["priya", "x", 6] as [string, string, number]));
    // priya's old best (4) is below the minimum, so no toast.
    expect(kinds(runs(1))).not.toContain("personal-score");
    const pb = allTimeBests(records([...history, rb("old2", "priya", "dev", 6), rb("old2", "priya", "dev", 6)]), "live");
    const k = (balls: Ball[]) => allTimeMilestones(pb, balls, (id) => id).map((m) => m.kind);
    expect(k(runs(2))).not.toContain("personal-score"); // 12 equals the old best
    expect(k(runs(3))).toContain("personal-score"); // 18 beats it
    expect(k(runs(4))).not.toContain("personal-score");
  });

  it("stays quiet for a player's first innings", () => {
    const balls = live(Array.from({ length: 3 }, () => ["newbie", "x", 6] as [string, string, number]));
    expect(kinds(balls)).not.toContain("personal-score");
  });

  it("doesn't double up with the all-time record", () => {
    const sixes = live(Array.from({ length: 7 }, () => ["rahul", "x", 6] as [string, string, number]));
    const k = kinds(sixes);
    expect(k).toContain("record-score");
    expect(k).not.toContain("personal-score");
  });

  it("announces a bowler beating their own best figures", () => {
    // dev has history but no wickets; give dev a 2/10 best first.
    const pb = allTimeBests(
      records([...history, rb("old3", "p1", "dev", 10), rb("old3", "p2", "dev", 0, true), rb("old3", "p3", "dev", 0, true)]),
      "live",
    );
    const w = (id: string): [string, string, number, boolean] => [id, "dev", 0, true];
    const k = (balls: Ball[]) => allTimeMilestones(pb, balls, (id) => id).map((m) => m.kind);
    expect(k(live([w("a"), w("b")]))).toContain("personal-figures"); // 2/0 beats 2/10
    expect(k(live([w("a")]))).not.toContain("personal-figures"); // 1 wicket isn't enough
  });
});

describe("projection", () => {
  it("projects at the current rate and two higher rates", () => {
    expect(projectedScores({ runs: 3, legalBalls: 5, maxBalls: 30 })).toBeNull();
    const p = projectedScores({ runs: 25, legalBalls: 18, maxBalls: 30 })!;
    expect(p.map((x) => x.runs)).toEqual([42, 45, 49]);
    expect(p[0].current).toBe(true);
    expect(p.map((x) => x.rate).slice(1)).toEqual([10, 12]);
  });

  it("finds the first innings score at the same stage", () => {
    const first = [
      { runs: 4 },
      { runs: 1, extra: "WIDE" as const },
      { runs: 0, wicket: { kind: "BOWLED" as const, playerOutId: "a" } },
      { runs: 1, extra: "WIDE" as const },
      { runs: 2 },
    ];
    expect(scoreAtStage(first, 2)).toEqual({ runs: 6, wickets: 1 });
    expect(scoreAtStage(first, 3)).toEqual({ runs: 10, wickets: 1 });
    expect(scoreAtStage(first, 4)).toBeNull();
    expect(scoreAtStage(first, 0)).toBeNull();
  });
});
