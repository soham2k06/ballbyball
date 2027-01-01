import { describe, expect, it } from "vitest";

import { capChanges, capHolders } from "./caps";
import type { RecordBall } from "./career";
import type { Ball } from "./types";

let seq = 0;
const ball = (matchId: string, batsmanId: string, bowlerId: string, runs: number, out = false): RecordBall => ({
  matchId,
  seq: seq++,
  innings: 0,
  batsmanId,
  bowlerId,
  runs,
  extra: null,
  wicket: out ? { kind: "BOWLED", playerOutId: batsmanId, fielderId: null } : null,
});

/** Records shaped like the API's: each player's batting and bowling balls. */
function records(balls: RecordBall[]) {
  const ids = new Set(balls.flatMap((b) => [b.batsmanId, b.bowlerId]));
  return [...ids].map((id) => ({
    id,
    batBalls: balls.filter((b) => b.batsmanId === id),
    bowlBalls: balls.filter((b) => b.bowlerId === id),
  }));
}

describe("capHolders", () => {
  const history = [
    ball("m1", "rahul", "amit", 6),
    ball("m1", "rahul", "amit", 4),
    ball("m1", "priya", "amit", 0, true),
    ball("m1", "sam", "dev", 0, true),
    ball("m1", "neel", "dev", 0, true),
  ];

  it("gives the orange cap to the top run scorer and purple to the top wicket taker", () => {
    const caps = capHolders(records(history));
    expect(caps.orange).toMatchObject({ id: "rahul", runs: 10 });
    expect(caps.purple).toMatchObject({ id: "dev", wickets: 2 });
  });

  it("breaks ties on strike rate", () => {
    const caps = capHolders(records([...history, ball("m1", "priya", "amit", 6), ball("m1", "priya", "amit", 4)]));
    // Both on 10; Priya took 3 balls, Rahul 2.
    expect(caps.orange?.id).toBe("rahul");
  });

  it("counts live balls and swaps out that match's saved ones", () => {
    const saved = [...history, ball("m2", "priya", "amit", 4)];
    const live = [
      ...[6, 6].map((r) => ({ ...ball("m2", "priya", "amit", r) }) as unknown as Ball),
      ...[0, 0, 0].map(() => ({ ...ball("m2", "x", "amit", 0, true) }) as unknown as Ball),
    ];
    const caps = capHolders(records(saved), { matchId: "m2", balls: live });
    expect(caps.orange).toMatchObject({ id: "priya", runs: 12 }); // the saved 4 isn't double counted
    expect(caps.purple).toMatchObject({ id: "amit", wickets: 4 });
  });

  it("has no holders before anyone scores or takes a wicket", () => {
    expect(capHolders([])).toEqual({ orange: null, purple: null });
  });

  it("announces a cap changing hands, and only then", () => {
    const name = (id: string) => id.toUpperCase();
    const before = capHolders(records(history));
    const after = capHolders(records([...history, ball("m1", "priya", "dev", 6), ball("m1", "priya", "dev", 6)]));
    const events = capChanges(before, after, name);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ kind: "orange-cap", title: "PRIYA takes the orange cap" });
    expect(events[0].description).toMatch(/^Most runs ever: /);
    expect(capChanges(before, after, (id) => id, "this month")[0].description).toMatch(/^Most runs this month: /);
    expect(events[0].description).toBe("Most runs ever: 12, passing RAHUL");
    expect(capChanges(after, after, name)).toEqual([]);
  });
});
