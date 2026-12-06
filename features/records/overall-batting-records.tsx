import { round } from "@/lib/utils";
import { BattingRecordsType } from "@/types";

import { StatGrid } from "./records-table";

function OverallBattingRecords({
  battingRecords,
  isFetching,
}: {
  battingRecords: BattingRecordsType[];
  isFetching: boolean;
}) {
  const allRecords = battingRecords.reduce(
    (
      acc,
      { runs, ballsFaced, fours, sixes, milestones, player, innings, notOuts },
    ) => {
      const outs = innings - notOuts;
      const highestScore = milestones.highestScore;

      acc.runs += runs;
      acc.balls += ballsFaced;
      acc.outs += outs;
      acc.fours += fours;
      acc.sixes += sixes;
      acc.thirties += milestones.thirties;
      acc.fifties += milestones.fifties;
      acc.hundreds += milestones.centuries;

      if (highestScore.runs > acc.highestScore.runs) {
        acc.highestScore = {
          runs: highestScore.runs,
          isNotOut: highestScore.isNotout,
          playerName: player.name,
        };
      }
      return acc;
    },
    {
      runs: 0,
      balls: 0,
      outs: 0,
      fours: 0,
      sixes: 0,
      thirties: 0,
      fifties: 0,
      hundreds: 0,
      highestScore: { runs: 0, isNotOut: false, playerName: "" },
      strikeRate: 0,
    },
  );

  const highestScore = allRecords.highestScore;

  return (
    <StatGrid
      isLoading={isFetching}
      items={[
        { label: "Runs", value: allRecords.runs },
        {
          label: "Highest score",
          value: highestScore.runs ? `${highestScore.runs}${highestScore.isNotOut ? "*" : ""}` : "-",
          by: highestScore.playerName || undefined,
        },
        { label: "Strike rate", value: allRecords.balls ? round((allRecords.runs / allRecords.balls) * 100) : "-" },
        { label: "Average", value: allRecords.outs ? round(allRecords.runs / allRecords.outs) : "-" },
        { label: "Fours", value: allRecords.fours },
        { label: "Sixes", value: allRecords.sixes },
        { label: "30s", value: allRecords.thirties },
        { label: "50s", value: allRecords.fifties },
        { label: "100s", value: allRecords.hundreds },
      ]}
    />
  );
}

export default OverallBattingRecords;
