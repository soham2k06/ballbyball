import { round } from "@/lib/utils";

import PointsGuide from "@/components/points-guide";

import { byRuns, byWickets, col, type Row } from "./columns";
import { RecordsTable, StatGrid } from "./records-table";

interface TableProps {
  rows: Row[];
  isLoading: boolean;
}

const rowKey = (x: Row) => x.r.id;
const player = (x: Row) => x.r;
const ratio = (a: number, b: number, times = 1) => (b ? round((a / b) * times, 1) : "-");

const total =
  (rows: Row[]) =>
  (of: (x: Row) => number): number =>
    rows.reduce((n, x) => n + of(x), 0);

export function BattingTable({ rows, isLoading }: TableProps) {
  const sum = total(rows);
  const runs = sum((x) => x.bat.runs);
  return (
    <div className="space-y-3">
      <StatGrid
        isLoading={isLoading}
        groups={[
          {
            className: "grid-cols-4 lg:grid-cols-8",
            items: [
              ["Runs", runs],
              ["Strike rate", ratio(runs, sum((x) => x.bat.balls), 100)],
              ["Average", ratio(runs, sum((x) => x.bat.outs))],
              ["Fours", sum((x) => x.bat.fours)],
              ["Sixes", sum((x) => x.bat.sixes)],
              ["30s", sum((x) => x.bat.thirties)],
              ["50s", sum((x) => x.bat.fifties)],
              ["100s", sum((x) => x.bat.centuries)],
            ],
          },
        ]}
      />
      <RecordsTable<Row>
        title="Most runs"
        rows={rows.filter((x) => x.r.inningsPlayed > 0).sort(byRuns)}
        rowKey={rowKey}
        player={player}
        isLoading={isLoading}
        columns={[
          col.runs,
          col.m,
          col.inn,
          col.hs,
          col.avg,
          col.sr,
          col.no,
          col.bf,
          col.fours,
          col.sixes,
          col.thirties,
          col.fifties,
          col.hundreds,
        ]}
      />
    </div>
  );
}

export function BowlingTable({ rows, isLoading }: TableProps) {
  const sum = total(rows);
  const balls = sum((x) => x.bowl.balls);
  const wickets = sum((x) => x.bowl.wickets);
  return (
    <div className="space-y-3">
      <StatGrid
        isLoading={isLoading}
        groups={[
          {
            className: "grid-cols-4 lg:grid-cols-8",
            items: [
              ["Wickets", wickets],
              ["Economy", ratio(sum((x) => x.bowl.runs), balls, 6)],
              ["Balls/wicket", ratio(balls, wickets)],
              ["Dots", sum((x) => x.bowl.dots)],
              ["Maidens", sum((x) => x.bowl.maidens)],
              ["3-fers", sum((x) => x.bowl.threeHauls)],
              ["5-fers", sum((x) => x.bowl.fiveHauls)],
              ["Hat-tricks", sum((x) => x.bowl.hatTricks)],
            ],
          },
          {
            className: "grid-cols-4 lg:grid-cols-8",
            items: [
              ["Extras", sum((x) => x.bowl.extras)],
              ["Catches", sum((x) => x.field.catches)],
              ["Run outs", sum((x) => x.field.runOuts)],
              ["Stumpings", sum((x) => x.field.stumpings)],
            ],
          },
        ]}
      />
      <RecordsTable<Row>
        title="Most wickets"
        rows={rows.filter((x) => x.bowl.balls > 0).sort(byWickets)}
        rowKey={rowKey}
        player={player}
        isLoading={isLoading}
        columns={[
          col.wkts,
          col.m,
          col.overs,
          col.conceded,
          col.best,
          col.econ,
          col.bowlSr,
          col.dots,
          col.maidens,
          col.extras,
          col.threes,
          col.foursW,
          col.fives,
          col.hatTricks,
        ]}
      />
    </div>
  );
}

export function MvpTable({ rows, isLoading }: TableProps) {
  return (
    <RecordsTable<Row>
      title="Most valuable players"
      action={<PointsGuide scope="career" />}
      rows={rows.filter((x) => x.r.matchesPlayed > 0)}
      rowKey={rowKey}
      player={player}
      isLoading={isLoading}
      columns={[
        col.pts,
        col.m,
        col.winRate,
        col.potm,
        col.perMatch,
        col.runs,
        col.wkts,
        col.thirties,
        col.fifties,
        col.hundreds,
        col.catches,
        col.runOuts,
        col.stumpings,
      ]}
    />
  );
}
