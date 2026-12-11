import { useRecords } from "@/api-hooks/use-records";
import { calcBestPerformance, getMVP, round } from "@/lib/utils";
import { PlayerPerformance, RecordsProps } from "@/types";

import { TabsContent } from "@/components/ui/tabs";

import OverallMVPRecords from "./overall-mvp-records";
import { RecordsTable } from "./records-table";

function MVP({ date, matches }: RecordsProps) {
  const { records = [], isFetching } = useRecords({ matches, date });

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
        rows={mvp}
        rowKey={(r) => r.playerId}
        name={(r) => r.name}
        isLoading={isFetching}
        primary={{ key: "pts", label: "Pts", title: "points", value: (r) => Math.round(r.points ?? 0) }}
        columns={[
          { key: "m", label: "M", title: "matches", value: (r) => r.matchesPlayed },
          { key: "win", label: "Win%", title: "matches won", value: (r) => `${round(r.winRate, 0)}%` },
          { key: "potm", label: "POTM", title: "player of the match awards", value: (r) => r.potm ?? 0 },
          { key: "ppm", label: "Pts/M", title: "points per match", value: (r) => (r.ppm ? round(r.ppm) : 0) },
          { key: "runs", label: "Runs", value: (r) => r.runsScored },
          { key: "wkts", label: "Wkts", title: "wickets", value: (r) => r.wicketsTaken },
          { key: "50", label: "50s", value: (r) => r.fifties },
          { key: "100", label: "100s", value: (r) => r.centuries },
          { key: "ct", label: "Ct", title: "catches", value: (r) => r.catches },
          { key: "ro", label: "RO", title: "run outs", value: (r) => r.runOuts },
          { key: "st", label: "St", title: "stumpings", value: (r) => r.stumpings },
        ]}
      />
      <OverallMVPRecords mvp={mvp} isFetching={isFetching} />
    </TabsContent>
  );
}

export default MVP;
