"use client";

import { useRecords } from "@/api-hooks/use-records";
import { careerBatting } from "@/lib/scoring";
import { round } from "@/lib/utils";
import { RecordsProps } from "@/types";

import { TabsContent } from "@/components/ui/tabs";

import OverallBattingRecords from "./overall-batting-records";
import { RecordsTable } from "./records-table";

function BattingRecords({ date, matches }: RecordsProps) {
  const { records = [], isFetching } = useRecords({
    matches,
    date,
  });

  const battingRecords = records
    .map((player) => {
      const bat = careerBatting(player.id, player.batBalls);
      return {
        player: { id: player.id, name: player.name },
        runs: bat.runs,
        ballsFaced: bat.balls,
        matchesPlayed: player.matchesPlayed,
        innings: player.inningsPlayed,
        milestones: {
          highestScore: bat.highest,
          thirties: bat.thirties,
          fifties: bat.fifties,
          centuries: bat.centuries,
        },
        average: bat.outs ? bat.runs / bat.outs : 0,
        strikeRate: bat.strikeRate,
        notOuts: bat.notOuts,
        fours: bat.fours,
        sixes: bat.sixes,
      };
    })
    .sort(
      (a, b) =>
        b.runs - a.runs ||
        b.strikeRate - a.strikeRate ||
        b.innings - a.innings ||
        b.matchesPlayed - a.matchesPlayed,
    );

  type Row = (typeof battingRecords)[number];
  const dash = (n: number, digits = 1) => (n ? round(n, digits) : "-");

  return (
    <TabsContent value="runs" className="mt-0">
      <RecordsTable<Row>
        title="Most runs"
        rows={battingRecords}
        rowKey={(r) => r.player.id}
        name={(r) => r.player.name}
        isLoading={isFetching}
        primary={{ key: "runs", label: "Runs", value: (r) => r.runs }}
        columns={[
          { key: "m", label: "M", title: "matches", value: (r) => r.matchesPlayed },
          { key: "inn", label: "Inn", title: "innings", value: (r) => r.innings },
          { key: "hs", label: "HS", title: "highest score", value: (r) => `${r.milestones.highestScore.runs}${r.milestones.highestScore.isNotout ? "*" : ""}` },
          { key: "avg", label: "Avg", title: "average", value: (r) => (r.innings ? (r.average === Infinity ? "-" : dash(r.average)) : "-") },
          { key: "sr", label: "SR", title: "strike rate", value: (r) => dash(r.strikeRate, 0) },
          { key: "no", label: "NO", title: "not outs", value: (r) => r.notOuts },
          { key: "bf", label: "BF", title: "balls faced", value: (r) => r.ballsFaced },
          { key: "4s", label: "4s", value: (r) => r.fours },
          { key: "6s", label: "6s", value: (r) => r.sixes },
          { key: "30", label: "30s", value: (r) => r.milestones.thirties },
          { key: "50", label: "50s", value: (r) => r.milestones.fifties },
          { key: "100", label: "100s", value: (r) => r.milestones.centuries },
        ]}
      />
      <OverallBattingRecords battingRecords={battingRecords} isFetching={isFetching} />
    </TabsContent>
  );
}

export default BattingRecords;
