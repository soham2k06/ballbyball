import { describe, expect, it } from "vitest";

import { allTimeBests, type AllTimeBests } from "./all-time";
import type { RecordBall } from "./career";
import { replay } from "./engine";
import { matchMilestones, recordsBefore } from "./match-milestones";
import {
  battingDetail,
  bowlingDetail,
  matchPhases,
  phaseScore,
  teamStats,
} from "./match-stats";
import type { Ball, MatchSetup } from "./types";

const setup: MatchSetup = {
  overs: 5,
  allowSinglePlayer: false,
  teams: [
    { id: "A", name: "Alpha", playerIds: ["a1", "a2", "a3", "a4", "a5", "a6"] },
    { id: "B", name: "Bravo", playerIds: ["b1", "b2", "b3", "b4", "b5", "b6"] },
  ],
};

type B = Partial<Ball> & { runs: number };
/** First-innings balls: a1 facing b1 with a2 at the other end, unless a ball says otherwise. */
const log = (balls: B[]): Ball[] =>
  balls.map((b, seq) => ({
    seq,
    innings: 0,
    batsmanId: "a1",
    nonStrikerId: "a2",
    bowlerId: "b1",
    extra: null,
    wicket: null,
    ...b,
  })) as Ball[];
const runs = (...rs: number[]): B[] => rs.map((r) => ({ runs: r }));
const out = (id = "a1"): B => ({
  runs: 0,
  batsmanId: id,
  wicket: { kind: "BOWLED", playerOutId: id },
});

describe("teamStats", () => {
  it("counts boundaries, dots, extras, the best stand and the best over", () => {
    const s = teamStats(
      log([
        ...runs(4, 6, 0, 1),
        { runs: 0, extra: "WIDE" },
        { runs: 2, extra: "BYE" },
        out(),
        ...runs(3),
      ]),
    );
    // Over one: 4+6+0+1+1+2 and a wicket = 14; over two: 3.
    expect(s).toMatchObject({
      fours: 1,
      sixes: 1,
      dots: 2,
      extras: 3,
      bestOver: 14,
      bestPartnership: 14,
    });
    expect(s.dotPercent).toBe(29); // 2 of 7 legal balls
  });

  it("is all zeroes before a ball is bowled", () => {
    expect(teamStats([])).toMatchObject({
      dotPercent: 0,
      bestOver: 0,
      bestPartnership: 0,
      runRate: 0,
    });
  });
});

describe("matchPhases", () => {
  it("covers every over once, whatever the length", () => {
    for (let overs = 3; overs <= 50; overs++) {
      const covered = matchPhases(overs).flatMap((p) =>
        Array.from({ length: p.to - p.from + 1 }, (_, i) => p.from + i),
      );
      expect(covered).toEqual(Array.from({ length: overs }, (_, i) => i + 1));
    }
    expect(matchPhases(20).map((p) => p.to)).toEqual([6, 16, 20]);
    expect(matchPhases(2)).toEqual([]);
  });

  it("scores a phase, and is null when it wasn't reached", () => {
    const balls = log([...runs(1, 1, 1, 1, 1, 1), ...runs(6, 0), out()]);
    expect(phaseScore(balls, { from: 1, to: 1 })).toEqual({
      runs: 6,
      wickets: 0,
      runRate: 6,
    });
    expect(phaseScore(balls, { from: 2, to: 3 })).toEqual({
      runs: 6,
      wickets: 1,
      runRate: 12,
    });
    expect(phaseScore(balls, { from: 4, to: 5 })).toBeNull();
  });
});

describe("player details", () => {
  it("breaks down how a batter scored", () => {
    const d = battingDetail(
      log([
        ...runs(1, 2, 4, 6, 0),
        { runs: 0, extra: "WIDE" },
        { runs: 1, extra: "BYE" },
        { runs: 3, extra: "NO_BALL" },
      ]),
      "a1",
    );
    // Faced 7 (not the wide); the 0 and the bye are dots.
    expect(d).toMatchObject({
      runs: 16,
      balls: 7,
      ones: 1,
      twos: 1,
      threes: 1,
      fours: 1,
      sixes: 1,
    });
    expect(d.dotPercent).toBe(29);
    expect(d.boundaryPercent).toBe(63);
  });

  it("adds boundaries and dots to a bowler's figures", () => {
    expect(
      bowlingDetail(
        log([...runs(4, 6, 0, 0), { runs: 0, extra: "WIDE" }]),
        "b1",
      ),
    ).toMatchObject({
      fours: 1,
      sixes: 1,
      wides: 1,
      dotPercent: 50,
    });
  });
});

describe("matchMilestones", () => {
  const bests = (over: Partial<AllTimeBests>): AllTimeBests => ({
    ...allTimeBests([]),
    ...over,
  });
  const of = (balls: B[], b: AllTimeBests | null = null) =>
    matchMilestones(replay(setup, log(balls)).innings, b);

  it("gives a batter one entry with everything they reached", () => {
    const [first, ...rest] = of(
      runs(6, 6, 6, 6, 6),
      bests({ playerScore: new Map([["a1", 20]]) }),
    );
    expect(first).toMatchObject({
      kind: "batting",
      playerIds: ["a1"],
      value: "30* (5)",
    });
    expect(first.labels).toEqual([
      "5 sixes in a row",
      "Personal best (was 20)",
      "30+ score",
    ]);
    expect(rest).toEqual([]);
  });

  it("puts the bigger innings first when two are worth the same", () => {
    const a2 = [6, 6, 0, 6, 6, 0, 6, 4].map((r) => ({
      runs: r,
      batsmanId: "a2",
      nonStrikerId: "a1",
    }));
    const found = of([...runs(6, 6, 0, 6, 6, 0, 6), ...a2]).filter(
      (m) => m.kind === "batting",
    );
    expect(found.map((m) => m.value)).toEqual(["34* (8)", "30* (7)"]);
  });

  it("finds hat-tricks and hauls", () => {
    const [m] = of([out("a1"), { ...out("a3") }, { ...out("a4") }]);
    expect(m).toMatchObject({
      kind: "bowling",
      playerIds: ["b1"],
      labels: ["Hat-trick", "3-wicket haul"],
    });
  });

  it("calls a record a record, not also a personal best", () => {
    const [m] = of(
      runs(6, 6, 4),
      bests({
        highestScore: { playerId: "a1", runs: 12 },
        playerScore: new Map([["a1", 12]]),
      }),
    );
    expect(m.labels).toEqual(["Highest score ever (was 12)"]);
  });

  it("stays quiet for an ordinary match", () => {
    expect(of(runs(1, 0, 4, 2))).toEqual([]);
  });

  it("only judges a match by the ones before it", () => {
    const ball = (matchId: string) => ({ matchId }) as RecordBall;
    const [r] = recordsBefore(
      [{ batBalls: [ball("1"), ball("2"), ball("3")], bowlBalls: [ball("3")] }],
      "2",
    );
    expect(r.batBalls.map((b) => b.matchId)).toEqual(["1"]);
    expect(r.bowlBalls).toEqual([]);
  });
});
