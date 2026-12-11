import { describe, expect, it } from "vitest";

import { matchPerformances } from "@/features/match/stats/performance";

import {
  addBall,
  replay,
  ScoringError,
  selectBatsmen,
  selectBowler,
  setBatsmen,
  type ScorerData,
} from "./engine";
import { careerBowling, type RecordBall } from "./career";
import { sharedPlayerIds } from "./shared";
import { EMPTY_LINEUP, type BallInput, type MatchSetup } from "./types";

// "s" plays for both teams.
const setup: MatchSetup = {
  overs: 2,
  allowSinglePlayer: false,
  teams: [
    { id: "A", name: "Alpha", playerIds: ["a1", "a2", "s"] },
    { id: "B", name: "Bravo", playerIds: ["b1", "b2", "s"] },
  ],
};
const empty: ScorerData = { balls: [], lineup: EMPTY_LINEUP };
const play = (data: ScorerData, inputs: BallInput[]) =>
  inputs.reduce((d, i) => addBall(setup, d, i), data);

describe("sharedPlayerIds", () => {
  it("finds players on both rosters", () => {
    expect(sharedPlayerIds(setup.teams)).toEqual(["s"]);
    expect(sharedPlayerIds([{ playerIds: ["a"] }, { playerIds: ["b"] }])).toEqual([]);
  });
});

describe("career bowling for a shared player", () => {
  it("counts hauls per innings, not per match", () => {
    const w = (seq: number, innings: number): RecordBall => ({
      matchId: "m", seq, innings, batsmanId: "x", bowlerId: "s", runs: 0, extra: null,
      wicket: { kind: "BOWLED", playerOutId: `x${seq}`, fielderId: null },
    });
    // Two wickets for each side in one match: two 2-wicket spells, not a 4-wicket haul.
    const bowl = careerBowling("s", [w(0, 0), w(1, 0), w(2, 1), w(3, 1)]);
    expect(bowl.wickets).toBe(4);
    expect(bowl.fourHauls).toBe(0);
    expect(bowl.bestSpell).toMatchObject({ wickets: 2 });
  });
});

describe("shared player in the scorer", () => {
  it("can't bowl while batting", () => {
    const d = selectBatsmen(setup, empty, ["s", "a1"]);
    expect(() => selectBowler(setup, d, "s")).toThrow(ScoringError);
    expect(selectBowler(setup, d, "b1").lineup.bowlerId).toBe("b1");
  });

  it("putting the bowler in to bat takes them off bowling", () => {
    // Second innings: Bravo bats, Alpha (with s) bowls.
    let d = selectBowler(setup, selectBatsmen(setup, empty, ["a1", "a2"]), "b1");
    d = play(d, [{ runs: 0, wicket: { kind: "BOWLED" } }]);
    d = play(selectBatsmen(setup, d, ["s"]), [{ runs: 0, wicket: { kind: "BOWLED" } }]);
    expect(replay(setup, d.balls).current).toBe(1);

    d = selectBowler(setup, selectBatsmen(setup, d, ["b1", "b2"]), "s");
    d = addBall(setup, d, { runs: 0, wicket: { kind: "BOWLED" } });
    expect(d.lineup).toMatchObject({ strikerId: null, bowlerId: "s" });

    // Only s is left to bat: picking them clears the bowler for the rest of the over.
    d = selectBatsmen(setup, d, ["s"]);
    expect(d.lineup).toMatchObject({ strikerId: "s", nonStrikerId: "b2", bowlerId: null });
    expect(() => selectBowler(setup, d, "s")).toThrow(ScoringError);
    d = selectBowler(setup, d, "a1");
    expect(addBall(setup, d, { runs: 1 }).balls.at(-1)).toMatchObject({ batsmanId: "s", bowlerId: "a1" });
  });

  it("setBatsmen also takes the bowler off", () => {
    const d = selectBowler(setup, selectBatsmen(setup, empty, ["a1", "a2"]), "s");
    expect(setBatsmen(setup, d, "s", "a2").lineup.bowlerId).toBeNull();
  });

  it("a batter can't be the fielder", () => {
    const d = selectBowler(setup, selectBatsmen(setup, empty, ["s", "a1"]), "b1");
    expect(() =>
      addBall(setup, d, { runs: 0, wicket: { kind: "CAUGHT", fielderId: "s" } }),
    ).toThrow(ScoringError);
    expect(addBall(setup, d, { runs: 0, wicket: { kind: "CAUGHT", fielderId: "b2" } }).balls).toHaveLength(1);
  });

  it("refuses a ball when the lineup has the bowler batting", () => {
    const bad: ScorerData = { balls: [], lineup: { strikerId: "s", nonStrikerId: "a1", bowlerId: "s" } };
    expect(() => addBall(setup, bad, { runs: 0 })).toThrow(ScoringError);
  });
});

describe("matchPerformances with a shared player", () => {
  it("gives one line per side, from that side's innings only", () => {
    // s bats for Alpha (scores 4), then bowls for Alpha in innings 2 (takes a wicket).
    let d = selectBowler(setup, selectBatsmen(setup, empty, ["s", "a1"]), "b1");
    d = play(d, [{ runs: 4 }, { runs: 0, wicket: { kind: "BOWLED" } }]);
    d = selectBatsmen(setup, d, ["a2"]);
    d = play(d, [{ runs: 0, wicket: { kind: "BOWLED" } }]);
    d = selectBowler(setup, selectBatsmen(setup, d, ["b1", "b2"]), "s");
    d = play(d, [{ runs: 0, wicket: { kind: "BOWLED" } }]);

    const state = replay(setup, d.balls);
    const match = {
      teams: setup.teams.map((t) => ({ name: t.name, players: t.playerIds.map((id) => ({ id, name: id })) })),
    };
    const perf = matchPerformances(match, state, null).filter((p) => p.playerId === "s");
    // s batted in Alpha's innings and bowled in Bravo's: both count for Alpha, and
    // nothing happened for Bravo, so there's no Bravo line (and no double count).
    expect(perf).toHaveLength(1);
    expect(perf[0]).toMatchObject({ team: "Alpha", runsScored: 4, wicketsTaken: 1, ballsBowled: 1 });
  });

  it("gives each side its own line and result", () => {
    // Innings 1: s bowls for Bravo and takes a1, then has to bat for Alpha and is out.
    let d = selectBowler(setup, selectBatsmen(setup, empty, ["a1", "a2"]), "s");
    d = play(d, [{ runs: 0, wicket: { kind: "BOWLED" } }]);
    d = selectBowler(setup, selectBatsmen(setup, d, ["s"]), "b1");
    d = play(d, [{ runs: 0, wicket: { kind: "BOWLED" } }]);
    // Innings 2: s bowls for Alpha; Bravo needs 1 and gets it.
    d = selectBowler(setup, selectBatsmen(setup, d, ["b1", "b2"]), "s");
    d = play(d, [{ runs: 1 }]);

    const state = replay(setup, d.balls);
    expect(state.result?.winner).toBe(1);
    const match = {
      teams: setup.teams.map((t) => ({ name: t.name, players: t.playerIds.map((id) => ({ id, name: id })) })),
    };
    const perf = matchPerformances(match, state, state.result).filter((p) => p.playerId === "s");
    expect(perf.find((p) => p.team === "Alpha")).toMatchObject({
      inningsPlayed: 1, isDuck: true, ballsBowled: 1, wicketsTaken: 0, matchesWon: 0,
    });
    expect(perf.find((p) => p.team === "Bravo")).toMatchObject({
      inningsPlayed: 0, ballsBowled: 1, wicketsTaken: 1, matchesWon: 1,
    });
  });
});
