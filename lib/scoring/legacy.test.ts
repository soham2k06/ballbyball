import { describe, expect, it } from "vitest";

import { convertLegacyMatch, parseLegacyType, repairLegacyEvents } from "./legacy";

const F = "0123456789abcdef01234567";

describe("parseLegacyType", () => {
  it.each([
    ["4", { runs: 4, extra: null, wicket: null }],
    ["0", { runs: 0, extra: null, wicket: null }],
    ["-20", { runs: 0, extra: "WIDE", wicket: null }],
    ["-24", { runs: 4, extra: "WIDE", wicket: null }],
    ["-36", { runs: 6, extra: "NO_BALL", wicket: null }],
    ["-52", { runs: 2, extra: "BYE", wicket: null }],
    ["-1_1", { runs: 0, extra: null, wicket: { kind: "BOWLED", playerOutId: "p", fielderId: null } }],
    ["-1_4", { runs: 0, extra: null, wicket: { kind: "CAUGHT_AND_BOWLED", playerOutId: "p", fielderId: null } }],
    [`-1_3_${F}_0`, { runs: 0, extra: null, wicket: { kind: "CAUGHT", playerOutId: "p", fielderId: F } }],
    [`-1_3_${F}`, { runs: 0, extra: null, wicket: { kind: "CAUGHT", playerOutId: "p", fielderId: F } }],
    [`-1_5_${F}_2`, { runs: 2, extra: null, wicket: { kind: "RUN_OUT", playerOutId: "p", fielderId: F } }],
    ["-1_7", { runs: 0, extra: null, wicket: { kind: "HIT_WICKET", playerOutId: "p", fielderId: null } }],
  ])("%s", (type, expected) => {
    expect(parseLegacyType(type, "p")).toEqual(expected);
  });

  it("drops runs leaked into catches and stumpings", () => {
    const issues: string[] = [];
    expect(parseLegacyType(`-1_6_${F}_3`, "p", (i) => issues.push(i)).runs).toBe(0);
    expect(issues).toHaveLength(1);
  });

  it("rejects garbage", () => {
    expect(() => parseLegacyType("-9", "p")).toThrow();
    expect(() => parseLegacyType("-1_9", "p")).toThrow();
  });
});

describe("convertLegacyMatch", () => {
  const teams = [
    { id: "A", name: "A", playerIds: ["a1", "a2"] },
    { id: "B", name: "B", playerIds: ["b1", "b2"] },
  ] as [any, any];

  it("assigns innings and seq, splits retired hurt into a ball + retirement", () => {
    const { balls, issues } = convertLegacyMatch(
      [
        { type: "1", batsmanId: "a1", bowlerId: "b1" },
        { type: "-1_8", batsmanId: "a2", bowlerId: "b1" },
        { type: "4", batsmanId: "b1", bowlerId: "a1" },
        { type: "0", batsmanId: "gone", bowlerId: "a2" }, // batsman left team B later
      ],
      teams,
    );
    expect(issues).toEqual([]);
    expect(balls.map((b) => [b.seq, b.innings, b.runs, b.wicket?.kind ?? null])).toEqual([
      [0, 0, 1, null],
      [1, 0, 0, null],
      [2, 0, 0, "RETIRED_HURT"],
      [3, 1, 4, null],
      [4, 1, 0, null],
    ]);
  });
});

describe("repairLegacyEvents", () => {
  const teams = [
    { id: "A", name: "A", playerIds: ["a1", "a2", "a3"] },
    { id: "B", name: "B", playerIds: ["b1", "b2", "b3"] },
  ] as [any, any];

  it("reassigns a second dismissal of an already-out player to the only possible victim", () => {
    const { events, repairs } = repairLegacyEvents(
      [
        { type: "1", batsmanId: "a1", bowlerId: "b1" },
        { type: "0", batsmanId: "a2", bowlerId: "b1" },
        { type: `-1_5_${F}_0`, batsmanId: "a2", bowlerId: "b1" }, // legit run out of a2
        { type: "1", batsmanId: "a3", bowlerId: "b1" },
        { type: "1", batsmanId: "a1", bowlerId: "b1" },
        { type: `-1_3_${F}_0`, batsmanId: "a2", bowlerId: "b1" }, // stale: a2 already out
      ],
      teams,
    );
    expect(repairs).toHaveLength(1);
    expect(repairs[0]).toMatchObject({ index: 5, from: "a2" });
    // a1 and a3 both batted and never appear again -> ambiguous? a3 faced before too.
    expect(events[5].batsmanId).toBe("a2");
    expect(repairs[0].to).toBeNull();
  });

  it("repairs when exactly one candidate stops batting", () => {
    const { events, repairs } = repairLegacyEvents(
      [
        { type: "1", batsmanId: "a1", bowlerId: "b1" },
        { type: `-1_5_${F}_0`, batsmanId: "a2", bowlerId: "b1" },
        { type: "1", batsmanId: "a3", bowlerId: "b1" },
        { type: `-1_3_${F}_0`, batsmanId: "a2", bowlerId: "b1" }, // really a1 (a3 bats on)
        { type: "4", batsmanId: "a3", bowlerId: "b1" },
      ],
      teams,
    );
    expect(repairs).toEqual([
      { index: 3, type: `-1_3_${F}_0`, from: "a2", to: "a1", reason: "batsman was already out" },
    ]);
    expect(events[3].batsmanId).toBe("a1");
  });

  it("leaves clean data alone", () => {
    const evs = [
      { type: "-1_1", batsmanId: "a1", bowlerId: "b1" },
      { type: "4", batsmanId: "a2", bowlerId: "b1" },
    ];
    expect(repairLegacyEvents(evs, teams)).toEqual({ events: evs, repairs: [] });
  });
});
