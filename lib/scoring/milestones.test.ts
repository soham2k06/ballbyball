import { describe, expect, it } from "vitest";

import { addBall, replay, selectBatsmen, selectBowler, type ScorerData } from "./engine";
import { detectMilestones, rivalryFact, teamMilestones, type TeamContext } from "./milestones";
import { keyBattles, matchupNote, pairKey, playerRivals, withMatch, type PairHistory } from "./rivalry";
import { EMPTY_LINEUP, type BallInput, type MatchSetup } from "./types";

const team = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
const setup = (overs = 5): MatchSetup => ({
  overs,
  allowSinglePlayer: false,
  teams: [
    { id: "A", name: "Alpha", playerIds: team("a", 6) },
    { id: "B", name: "Bravo", playerIds: team("b", 6) },
  ],
});

type Step = BallInput | number | { bat: string } | { bowl: string };
const W = (kind: "BOWLED" | "RUN_OUT" = "BOWLED"): BallInput => ({
  runs: 0,
  wicket: { kind, fielderId: kind === "RUN_OUT" ? "b2" : null },
});
const WD: BallInput = { runs: 0, extra: "WIDE" };
const BYE = (n: number): BallInput => ({ runs: n, extra: "BYE" });

/** Plays `steps` (a1/a2 vs b1 to start) and returns the milestone kinds of the last ball. */
function kindsAfter(steps: Step[], opts: { overs?: number; history?: PairHistory[] } = {}) {
  const s = setup(opts.overs);
  let d: ScorerData = selectBowler(s, selectBatsmen(s, { balls: [], lineup: EMPTY_LINEUP }, ["a1", "a2"]), "b1");
  for (const step of steps) {
    if (typeof step === "number") d = addBall(s, d, { runs: step });
    else if ("bat" in step) d = selectBatsmen(s, d, [step.bat]);
    else if ("bowl" in step) d = selectBowler(s, d, step.bowl);
    else d = addBall(s, d, step);
  }
  const state = replay(s, d.balls);
  const inn = state.innings[d.balls.at(-1)!.innings as 0 | 1];
  const history = opts.history && new Map(opts.history.map((h) => [pairKey(h.batsmanId, h.bowlerId), h]));
  return detectMilestones(inn, state.target, (id) => id, history).map((m) => m.kind);
}

describe("detectMilestones", () => {
  it("batter 30 / 50 fire once, as crossed", () => {
    // a1 keeps strike with 4s/6s; a 5-over setup needs new bowlers each over.
    const thirty = [6, 6, 6, 6, 6];
    expect(kindsAfter(thirty)).toContain("bat-30");
    expect(kindsAfter([...thirty, 0])).not.toContain("bat-30");
    // Over ends (a2 on strike), a single gets a1 back on strike: 30 + 18 + 4 = 52.
    const fifty = kindsAfter([...thirty, 0, { bowl: "b2" }, 1, 6, 6, 6, 4]);
    expect(fifty).toContain("bat-50");
    expect(fifty).not.toContain("bat-30");
  });

  it("hat-trick of boundaries, and 4 in a row", () => {
    expect(kindsAfter([4, 6, 4])).toContain("boundaries");
    expect(kindsAfter([4, 0, 4, 4])).not.toContain("boundaries");
    expect(kindsAfter([4, 4, 4, 4])).toContain("boundaries");
  });

  it("hat-trick of sixes beats the boundary streak", () => {
    const k = kindsAfter([6, 6, 6]);
    expect(k).toContain("sixes");
    expect(k).not.toContain("boundaries");
    expect(kindsAfter([4, 6, 6])).toContain("boundaries");
  });

  it("blitz fires as soon as the runs come, however few balls it took", () => {
    expect(kindsAfter([6, 6])).not.toContain("blitz");
    expect(kindsAfter([6, 6, 6])).toContain("blitz"); // 18 off 3
    expect(kindsAfter([4, 4, 4, 2, 2, 2])).toContain("blitz"); // 18 off 6
    expect(kindsAfter([4, 4, 4, 2, 2, 1])).not.toContain("blitz");
  });

  it("blitz fires once per streak, and again when it grows to a bigger mark", () => {
    expect(kindsAfter([6, 6, 6, 6])).not.toContain("blitz");
    expect(kindsAfter([6, 6, 6, 6, 6])).toContain("blitz"); // 30 off 5
    expect(kindsAfter([4, 4, 4, 2, 2, 2, { bowl: "b2" }, 1])).not.toContain("blitz");
    // 30 comes up on the 11th ball of the streak (31 off 11), not at a fixed 12-ball mark.
    const over2 = [4, 4, 2, 2];
    expect(kindsAfter([4, 4, 4, 2, 2, 2, { bowl: "b2" }, 1, ...over2.slice(0, 3)])).not.toContain("blitz");
    expect(kindsAfter([4, 4, 4, 2, 2, 2, { bowl: "b2" }, 1, ...over2])).toContain("blitz");
    expect(kindsAfter([4, 4, 4, 2, 2, 2, { bowl: "b2" }, 1, ...over2, 0])).not.toContain("blitz");
  });

  it("drought: few runs over a long spell", () => {
    const dots = Array(11).fill(0);
    expect(kindsAfter([...dots.slice(0, 6), { bowl: "b2" }, ...dots.slice(6), 1], { overs: 5 })).toContain("drought");
    expect(
      kindsAfter([...dots.slice(0, 6), { bowl: "b2" }, ...dots.slice(6), 1, { bowl: "b3" }, 0], { overs: 5 }),
    ).not.toContain("drought");
  });

  it("golden and diamond ducks", () => {
    expect(kindsAfter([W()])).toContain("golden-duck");
    expect(kindsAfter([0, W()])).not.toContain("golden-duck");
    // Non-striker run out without facing.
    expect(kindsAfter([{ runs: 0, wicket: { kind: "RUN_OUT", playerOutId: "a2", fielderId: "b2" } }])).toContain(
      "diamond-duck",
    );
  });

  it("on a hat-trick, then the hat-trick; wides in between don't break it", () => {
    expect(kindsAfter([W(), { bat: "a3" }, W()])).toContain("on-hat-trick");
    expect(kindsAfter([W(), { bat: "a3" }, WD, W(), { bat: "a4" }, W()])).toContain("hat-trick");
    expect(kindsAfter([W(), { bat: "a3" }, 0, W()])).not.toContain("on-hat-trick");
  });

  it("run outs don't count towards a hat-trick", () => {
    expect(kindsAfter([W(), { bat: "a3" }, W("RUN_OUT")])).not.toContain("on-hat-trick");
  });

  it("maiden and wicket maiden; byes don't spoil a maiden", () => {
    expect(kindsAfter([0, 0, 0, 0, 0, 0])).toContain("maiden");
    expect(kindsAfter([0, BYE(2), 0, 0, 0, 0])).toContain("maiden");
    expect(kindsAfter([0, 0, W(), { bat: "a3" }, 0, 0, 0])).toContain("wicket-maiden");
    expect(kindsAfter([0, 0, 0, 0, 0, 1])).not.toContain("maiden");
  });

  it("partnership and team 50", () => {
    const k = kindsAfter([6, 6, 6, 6, 6, 6, { bowl: "b2" }, 6, 6, 4]);
    expect(k).toContain("stand-50");
    expect(k).toContain("team-50");
  });

  it("collapse: 3 wickets for <= 10 runs", () => {
    expect(kindsAfter([4, W(), { bat: "a3" }, 1, W(), { bat: "a4" }, 0, W()])).toContain("collapse");
    expect(kindsAfter([6, 6, W(), { bat: "a3" }, 1, W(), { bat: "a4" }, W()])).not.toContain("collapse");
  });

  it("wide teases at 5 and 10", () => {
    expect(kindsAfter([WD, WD, WD, WD])).not.toContain("wides-5");
    expect(kindsAfter([WD, WD, WD, WD, WD])).toContain("wides-5");
    expect(kindsAfter(Array(10).fill(WD))).toContain("wides-10");
  });

  it("last over", () => {
    expect(kindsAfter([0, 0, 0, 0, 0, 1], { overs: 2 })).toContain("last-over");
    expect(kindsAfter([0, 0, 0, 0, 0, 1], { overs: 3 })).not.toContain("last-over");
  });

  it("rivalry: same bowler gets the batter again", () => {
    const history = [{ batsmanId: "a1", bowlerId: "b1", runs: 10, balls: 12, wickets: 3, dots: 6, boundaries: 1 }];
    expect(kindsAfter([W()], { history })).toContain("rivalry-again");
    expect(kindsAfter([W()], { history: [{ ...history[0], wickets: 1 }] })).not.toContain("rivalry-again");
  });
});

describe("rivalryFact", () => {
  const h = (bowlerId: string, runs: number, balls: number, wickets: number): PairHistory => ({
    batsmanId: "a1",
    bowlerId,
    runs,
    balls,
    wickets,
    dots: 0,
    boundaries: 0,
  });
  const fact = (history: PairHistory[]) => rivalryFact("a1", "b1", history, (id) => id)?.kind ?? null;

  it("nemesis only when clearly the most dismissals", () => {
    expect(fact([h("b1", 20, 30, 4), h("b2", 20, 30, 2)])).toBe("rivalry-nemesis");
    expect(fact([h("b1", 20, 30, 4), h("b2", 20, 30, 4)])).toBe(null);
  });

  it("favourite bowler: most runs at a high strike rate", () => {
    expect(fact([h("b1", 60, 30, 1), h("b2", 20, 30, 0)])).toBe("rivalry-bunny");
    expect(fact([h("b1", 60, 50, 1)])).toBe(null);
  });

  it("never dismissed over a long time", () => {
    expect(fact([h("b1", 30, 40, 0)])).toBe("rivalry-unbeaten");
    expect(fact([h("b1", 10, 12, 0)])).toBe(null);
  });
});

describe("rivalry helpers", () => {
  const p = (batsmanId: string, bowlerId: string, runs: number, balls: number, wickets: number): PairHistory => ({
    batsmanId,
    bowlerId,
    runs,
    balls,
    wickets,
    dots: 0,
    boundaries: 0,
  });
  const name = (id: string) => id;

  it("withMatch adds the live match onto history", () => {
    const merged = withMatch([p("a1", "b1", 10, 10, 1)], [
      { batsmanId: "a1", bowlerId: "b1", runs: 4, extra: null, wicket: null },
      { batsmanId: "a2", bowlerId: "b1", runs: 1, extra: null, wicket: null },
    ]);
    expect(merged.find((x) => x.batsmanId === "a1")).toMatchObject({ runs: 14, balls: 11 });
    expect(merged.find((x) => x.batsmanId === "a2")).toMatchObject({ runs: 1, balls: 1 });
  });

  it("matchupNote picks the strongest notable fact, or nothing", () => {
    const pairs = [p("a1", "b1", 10, 20, 3), p("a2", "b1", 50, 20, 0)];
    expect(matchupNote("b1", ["a1", "a2"], pairs, name)).toEqual({ text: "a2 has taken 50 off 20 balls", tone: "batter" });
    expect(matchupNote("b1", ["a1"], pairs, name)?.tone).toBe("bowler");
    expect(matchupNote("b1", ["a3"], pairs, name)).toBe(null);
  });

  it("keyBattles only between the two squads, with enough history", () => {
    const pairs = [p("a1", "b1", 5, 24, 4), p("a2", "b1", 2, 3, 1), p("b1", "a1", 50, 20, 0)];
    const battles = keyBattles(["a1", "a2"], ["b1"], pairs, name);
    expect(battles).toHaveLength(1);
    expect(battles[0].headline).toBe("b1 has dismissed a1 4 times");
  });

  it("playerRivals finds nemesis, favourite bowler, bunny and toughest batter", () => {
    const ball = (batsmanId: string, bowlerId: string, runs: number, out = false) => ({
      batsmanId,
      bowlerId,
      runs,
      extra: null,
      wicket: out ? { kind: "BOWLED" as const, playerOutId: batsmanId, fielderId: null } : null,
    });
    const batting = [ball("a1", "b1", 0, true), ball("a1", "b1", 0, true), ...Array(4).fill(ball("a1", "b2", 6))];
    const bowling = [ball("b3", "a1", 0, true), ball("b3", "a1", 0, true), ...Array(3).fill(ball("b4", "a1", 6))];
    expect(playerRivals("a1", batting, bowling)).toMatchObject({
      nemesis: { id: "b1", wickets: 2 },
      favouriteBowler: { id: "b2", runs: 24 },
      bunny: { id: "b3", wickets: 2 },
      toughestBatter: { id: "b4", runs: 18 },
    });
  });
});

describe("teamMilestones (instant scorer: balls only, no players)", () => {
  type Step = number | "W" | "Wd";
  const toBalls = (steps: Step[]) =>
    steps.map((s) =>
      s === "W"
        ? { runs: 0, extra: null, wicket: { kind: "BOWLED" as const, playerOutId: "-" } }
        : s === "Wd"
          ? { runs: 0, extra: "WIDE" as const, wicket: null }
          : { runs: s, extra: null, wicket: null },
    );
  const kinds = (steps: Step[], ctx: TeamContext = {}) =>
    teamMilestones(toBalls(steps) as never, { anonymous: true, ...ctx }).map((m) => m.kind);

  it("blitz, drought and team score work without players", () => {
    expect(kinds([6, 6, 6])).toContain("blitz");
    expect(kinds(Array(12).fill(0))).toContain("drought");
    expect(kinds([6, 6, 6, 6, 6, 6, 6, 6, 2])).toContain("team-50");
  });

  it("streaks of boundaries, sixes and wickets", () => {
    expect(kinds([4, 6, 4])).toContain("boundaries");
    expect(kinds([6, 6, 6])).toContain("sixes");
    expect(kinds([1, "W", "W"])).toContain("two-in-two");
    expect(kinds(["W", "Wd", "W", "W"])).toContain("wicket-streak");
    expect(kinds(["W", 0, "W"])).not.toContain("two-in-two");
  });

  it("calls the chase result", () => {
    const chase = { target: 10, maxBalls: 6 };
    expect(kinds([4, 6], chase)).toContain("chase-won");
    expect(kinds([1, 1, 1, 1, 1, 1], chase)).toContain("chase-lost");
    expect(kinds([1, 1, 1, 1, 1, 4], chase)).toContain("chase-tie");
    expect(kinds([1, 1], chase)).not.toContain("chase-lost");
  });

  it("leaves player-specific streaks to the full scorer", () => {
    const named = teamMilestones(toBalls([6, 6, 6]) as never, {}).map((m) => m.kind);
    expect(named).not.toContain("sixes");
    expect(named).toContain("blitz");
  });
});

