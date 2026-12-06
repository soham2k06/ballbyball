import { getBowlerBestSpellStr, round } from "@/lib/utils";
import { BowlingRecordsType } from "@/types";

import { StatGrid } from "./records-table";

function OverallBowlingRecords({
  bowlingRecords,
  isFetching,
}: {
  bowlingRecords: BowlingRecordsType[];
  isFetching: boolean;
}) {
  const allRecords = bowlingRecords.reduce(
    (
      acc,
      {
        wickets,
        bestSpell,
        player,
        dots,
        totalBalls,
        fiveHauls,
        maidens,
        runsConceded,
        threeHauls,
        hattricks,
      },
    ) => {
      acc.wickets += wickets;
      acc.dots += dots;
      acc.fiveHauls += fiveHauls;
      acc.maidens += maidens;
      acc.runsConceded += runsConceded;
      acc.threeHauls += threeHauls;
      acc.hattricks += hattricks;
      acc.totalBalls += totalBalls;

      if (bestSpell && bestSpell.wickets === acc.bestSpell.wickets) {
        if (bestSpell.runs < acc.bestSpell.runs) {
          acc.bestSpell = {
            ...bestSpell,
            playerName: player.name,
          };
        }
      }
      if (bestSpell && bestSpell.wickets > acc.bestSpell.wickets) {
        acc.bestSpell = {
          ...bestSpell,
          playerName: player.name,
        };
      }

      return acc;
    },
    {
      wickets: 0,
      bestSpell: { wickets: 0, runs: 0, playerName: "" },
      dots: 0,
      fiveHauls: 0,
      maidens: 0,
      runsConceded: 0,
      totalBalls: 0,
      threeHauls: 0,
      hattricks: 0,
    },
  );

  const bestSpell = allRecords.bestSpell;

  return (
    <StatGrid
      isLoading={isFetching}
      items={[
        { label: "Wickets", value: allRecords.wickets },
        {
          label: "Best bowling",
          value: bestSpell.wickets ? getBowlerBestSpellStr(bestSpell) : "-",
          by: bestSpell.wickets ? bestSpell.playerName : undefined,
        },
        {
          label: "Economy",
          value: allRecords.totalBalls ? round(allRecords.runsConceded / (allRecords.totalBalls / 6)) : "-",
        },
        {
          label: "Balls per wicket",
          value: allRecords.wickets ? round(allRecords.totalBalls / allRecords.wickets) : "-",
        },
        { label: "Dot balls", value: allRecords.dots },
        { label: "Maidens", value: allRecords.maidens },
        { label: "3-wicket hauls", value: allRecords.threeHauls },
        { label: "5-wicket hauls", value: allRecords.fiveHauls },
        { label: "Hat-tricks", value: allRecords.hattricks },
      ]}
    />
  );
}

export default OverallBowlingRecords;
