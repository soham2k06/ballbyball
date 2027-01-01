import { strikerRanking } from "@/lib/scoring";

import { byRuns, byWickets, type Row } from "./columns";

const most = (rows: Row[], of: (x: Row) => number) =>
  rows.filter((x) => of(x) > 0).sort((a, b) => of(b) - of(a));

/**
 * Everyone in the running for an award, its winner first. `rows` come most valuable first. Records
 * and player profiles both read these, so they always name the same winner.
 */
export const RANKINGS = {
  mvp: (rows: Row[]) => rows.filter((x) => x.mvp.points > 0),
  orange: (rows: Row[]) => rows.filter((x) => x.bat.runs > 0).sort(byRuns),
  purple: (rows: Row[]) => rows.filter((x) => x.bowl.wickets > 0).sort(byWickets),
  striker: (rows: Row[]) =>
    strikerRanking(rows.map((x) => ({ ...x, runs: x.bat.runs, balls: x.bat.balls }))) as Row[],
  dots: (rows: Row[]) => most(rows, (x) => x.bowl.dots),
  catches: (rows: Row[]) => most(rows, (x) => x.field.catches),
  fours: (rows: Row[]) => most(rows, (x) => x.bat.fours),
  sixes: (rows: Row[]) => most(rows, (x) => x.bat.sixes),
} satisfies Record<string, (rows: Row[]) => Row[]>;

export type AwardKey = keyof typeof RANKINGS;
/** In the order a player's are listed. */
export const AWARDS = Object.keys(RANKINGS) as AwardKey[];
