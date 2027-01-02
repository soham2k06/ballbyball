import { careerBatting, careerBowling, careerFielding } from "@/lib/scoring";
import { calcBestPerformance, getMVP, getOverStr, round } from "@/lib/utils";
import type { PlayerPerformance, RecordType } from "@/types";

import type { Column } from "./sort-rows";

/** A player with their career worked out, for every table and leaderboard. */
export interface Row {
  r: RecordType;
  bat: ReturnType<typeof careerBatting>;
  bowl: ReturnType<typeof careerBowling>;
  field: ReturnType<typeof careerFielding>;
  mvp: PlayerPerformance;
}

/** Most valuable first. */
export function recordRows(records: RecordType[]): Row[] {
  const byId = new Map(records.map((r) => [r.id, r]));
  return calcBestPerformance({ playersPerformance: getMVP(records) }).map((mvp) => {
    const r = byId.get(mvp.playerId)!;
    return {
      r,
      mvp,
      bat: careerBatting(r.id, r.batBalls),
      bowl: careerBowling(r.id, r.bowlBalls),
      field: careerFielding(r.id, r.fieldBalls),
    };
  });
}

type Spell = { runs: number; wickets: number; balls: number };
/** Sorts figures: more wickets, then fewer runs. */
export const spellRank = (s: Pick<Spell, "runs" | "wickets">) => s.wickets - s.runs / 1000;
/** "72* (41)": the balls it took. */
export const bestScore = ({ bat: { highest: h } }: Row) =>
  `${h.runs}${h.isNotout ? "*" : ""}${h.balls ? ` (${h.balls})` : ""}`;
/** "12/3 (4)": the overs it took. */
export const bestSpell = ({ bowl: { bestSpell: s } }: Row) =>
  s ? `${s.runs}/${s.wickets} (${getOverStr(s.balls)})` : "-";

const perMatch = (x: Row) => (x.r.matchesPlayed ? x.mvp.points / x.r.matchesPlayed : null);
const winRate = (x: Row) => (x.r.matchesPlayed ? (x.r.matchesWon / x.r.matchesPlayed) * 100 : null);
const dotRate = (x: Row) => (x.bowl.balls ? (x.bowl.dots / x.bowl.balls) * 100 : null);

/** A column that isn't a whole number, or may have nothing to show. */
const decimal = (
  column: Pick<Column<Row>, "key" | "label" | "title" | "low">,
  of: (x: Row) => number | null,
  digits = 1,
  unit = "",
): Column<Row> => ({
  ...column,
  sort: of,
  value: (x) => {
    const n = of(x);
    return n === null ? "-" : `${round(n, digits)}${unit}`;
  },
});

export const col = {
  m: { key: "m", label: "M", title: "matches", value: (x) => x.r.matchesPlayed },
  inn: { key: "inn", label: "Inn", title: "times batted", value: (x) => x.r.inningsPlayed },
  runs: { key: "runs", label: "Runs", value: (x) => x.bat.runs },
  bf: { key: "bf", label: "BF", title: "balls faced", value: (x) => x.bat.balls },
  hs: { key: "hs", label: "HS", title: "highest score", value: bestScore, sort: (x) => x.bat.highest.runs },
  avg: decimal({ key: "avg", label: "Avg", title: "runs per time out" }, (x) => (x.bat.outs ? x.bat.average : null)),
  sr: decimal({ key: "sr", label: "SR", title: "runs per 100 balls" }, (x) => (x.bat.balls ? x.bat.strikeRate : null), 0),
  no: { key: "no", label: "NO", title: "not outs", value: (x) => x.bat.notOuts },
  fours: { key: "4s", label: "4s", value: (x) => x.bat.fours },
  sixes: { key: "6s", label: "6s", value: (x) => x.bat.sixes },
  thirties: { key: "30", label: "30s", value: (x) => x.bat.thirties },
  fifties: { key: "50", label: "50s", value: (x) => x.bat.fifties },
  hundreds: { key: "100", label: "100s", value: (x) => x.bat.centuries },
  boundary: decimal(
    { key: "bdry", label: "Bdry %", title: "share of runs in fours and sixes" },
    (x) => x.bat.boundaryRate,
    0,
    "%",
  ),
  perSix: decimal(
    { key: "bp6", label: "Balls/6", title: "balls per six", low: true },
    (x) => (x.bat.sixes ? x.bat.balls / x.bat.sixes : null),
  ),
  perFour: decimal(
    { key: "bp4", label: "Balls/4", title: "balls per four", low: true },
    (x) => (x.bat.fours ? x.bat.balls / x.bat.fours : null),
  ),
  overs: { key: "ov", label: "Overs", value: (x) => getOverStr(x.bowl.balls), sort: (x) => x.bowl.balls },
  wkts: { key: "wkts", label: "Wkts", title: "wickets", value: (x) => x.bowl.wickets },
  conceded: { key: "rc", label: "Runs", title: "runs conceded", value: (x) => x.bowl.runs },
  econ: {
    key: "econ",
    label: "Econ",
    title: "runs per over",
    low: true,
    value: (x) => (x.bowl.balls ? x.bowl.economy.toFixed(2) : "-"),
    sort: (x) => (x.bowl.balls ? x.bowl.economy : null),
  },
  best: {
    key: "best",
    label: "Best",
    title: "best bowling",
    value: bestSpell,
    sort: (x) => (x.bowl.bestSpell ? spellRank(x.bowl.bestSpell) : null),
  },
  bowlSr: decimal({ key: "bsr", label: "SR", title: "balls per wicket", low: true }, (x) =>
    x.bowl.wickets ? x.bowl.strikeRate : null,
  ),
  dots: { key: "dots", label: "Dots", value: (x) => x.bowl.dots },
  dotRate: decimal({ key: "dotp", label: "Dot %", title: "share of balls bowled that were dots" }, dotRate, 0, "%"),
  maidens: { key: "md", label: "Mdns", title: "maidens", value: (x) => x.bowl.maidens },
  extras: { key: "ex", label: "Extras", title: "wides, no-balls and byes bowled", low: true, value: (x) => x.bowl.extras },
  threes: { key: "3w", label: "3W", title: "3-wicket hauls", value: (x) => x.bowl.threeHauls },
  foursW: { key: "4w", label: "4W", title: "4-wicket hauls", value: (x) => x.bowl.fourHauls },
  fives: { key: "5w", label: "5W", title: "5-wicket hauls", value: (x) => x.bowl.fiveHauls },
  hatTricks: { key: "ht", label: "HT", title: "hat-tricks", value: (x) => x.bowl.hatTricks },
  pts: { key: "pts", label: "Pts", title: "MVP points", value: (x) => x.mvp.points },
  potm: { key: "potm", label: "POTM", title: "player of the match awards", value: (x) => x.r.potm ?? 0 },
  perMatch: decimal({ key: "ppm", label: "Pts/M", title: "points per match" }, perMatch, 0),
  won: { key: "won", label: "Won", title: "matches won", value: (x) => x.r.matchesWon },
  winRate: decimal({ key: "win", label: "Win %", title: "matches won" }, winRate, 0, "%"),
  catches: { key: "ct", label: "Ct", title: "catches", value: (x) => x.field.catches },
  runOuts: { key: "ro", label: "RO", title: "run outs", value: (x) => x.field.runOuts },
  stumpings: { key: "st", label: "St", title: "stumpings", value: (x) => x.field.stumpings },
} satisfies Record<string, Column<Row>>;

/** Same order as the orange cap, to the last tie. */
export const byRuns = (a: Row, b: Row) => b.bat.runs - a.bat.runs || b.bat.strikeRate - a.bat.strikeRate;
/** Same order as the purple cap. */
export const byWickets = (a: Row, b: Row) => b.bowl.wickets - a.bowl.wickets || a.bowl.economy - b.bowl.economy;
