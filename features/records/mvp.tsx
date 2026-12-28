import { useRecords } from "@/api-hooks/use-records";
import { calcBestPerformance, getMVP, round } from "@/lib/utils";
import { PlayerPerformance, RecordsProps } from "@/types";

import PointsGuide from "@/components/points-guide";
import { TabsContent } from "@/components/ui/tabs";

import OverallMVPRecords from "./overall-mvp-records";
import { RecordsTable } from "./records-table";

function MVP({ date, matches }: RecordsProps) {
  const { records = [], isLoading: isFetching } = useRecords({ matches, date });

  const mvpRecords = getMVP(records);

  const calculateMVP = (players: PlayerPerformance[]) => {
    const performance = calcBestPerformance({ playersPerformance: players });
    return performance.map((p) => {
      const matchesPlayed = p.matchesPlayed;

      const ppm = matchesPlayed ? (p.points ?? 0) / matchesPlayed : 0;

      const winRate = matchesPlayed ? (p.matchesWon / matchesPlayed) * 100 : 0;

      return {
        ...p,
        winRate,
        ppm,
      };
    });
  };

  const mvp = calculateMVP(mvpRecords);

  type Row = (typeof mvp)[number];

  return (
    <TabsContent value="mvp" className="mt-0">
      <RecordsTable<Row>
        title="Most valuable players"
        action={<PointsGuide scope="career" />}
        rows={mvp}
        rowKey={(r) => r.playerId}
        name={(r) => r.name}
        isLoading={isFetching}
        primary={{
          key: "pts",
          label: "Pts",
          value: (r) => Math.round(r.points ?? 0),
        }}
        columns={[
          { key: "m", label: "Matches", value: (r) => r.matchesPlayed },
          {
            key: "win",
            label: "Win %",
            value: (r) => `${round(r.winRate, 0)}%`,
          },
          {
            key: "potm",
            label: "POTM",
            title: "player of the match awards",
            value: (r) => r.potm ?? 0,
          },
          { key: "ppm", label: "Pts/match", value: (r) => Math.round(r.ppm) },
          { key: "runs", label: "Runs", value: (r) => r.runsScored },
          { key: "wkts", label: "Wickets", value: (r) => r.wicketsTaken },
          { key: "50", label: "50s", value: (r) => r.fifties },
          { key: "100", label: "100s", value: (r) => r.centuries },
          { key: "ct", label: "Catches", value: (r) => r.catches },
          { key: "ro", label: "Run outs", value: (r) => r.runOuts },
          { key: "st", label: "Stumpings", value: (r) => r.stumpings },
        ]}
      />
      <OverallMVPRecords mvp={mvp} isFetching={isFetching} />
    </TabsContent>
  );
}

export default MVP;
