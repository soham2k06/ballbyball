import { useRecords } from "@/api-hooks/use-records";
import { careerBowling } from "@/lib/scoring";
import { getBowlerBestSpellStr, getOverStr, round } from "@/lib/utils";
import { RecordsProps } from "@/types";

import { TabsContent } from "@/components/ui/tabs";

import OverallBowlingRecords from "./overall-bowling-records";
import { RecordsTable } from "./records-table";

function BowlingRecords({ date, matches }: RecordsProps) {
  const { records = [], isLoading: isFetching } = useRecords({ matches, date });

  const bowlingRecords = records
    .map((player) => {
      const bowl = careerBowling(player.id, player.bowlBalls);
      return {
        player: { id: player.id, name: player.name },
        matchesPlayed: player.matchesPlayed,
        wickets: bowl.wickets,
        totalBalls: bowl.balls,
        economy: bowl.economy,
        strikeRate: bowl.strikeRate,
        maidens: bowl.maidens,
        threeHauls: bowl.threeHauls,
        fourHauls: bowl.fourHauls,
        fiveHauls: bowl.fiveHauls,
        bestSpell: bowl.bestSpell ?? { wickets: 0, runs: 0, balls: 0 },
        runsConceded: bowl.runs,
        dots: bowl.dots,
        hattricks: bowl.hatTricks,
      };
    })
    .sort((a, b) => {
      return a.matchesPlayed === 0 && b.matchesPlayed === 0
        ? 0
        : a.matchesPlayed === 0
          ? 1
          : b.matchesPlayed === 0
            ? -1
            : b.wickets - a.wickets ||
              a.economy - b.economy ||
              a.matchesPlayed - b.matchesPlayed;
    });

  type Row = (typeof bowlingRecords)[number];

  return (
    <TabsContent value="wickets" className="mt-0">
      <RecordsTable<Row>
        title="Most wickets"
        rows={bowlingRecords}
        rowKey={(r) => r.player.id}
        name={(r) => r.player.name}
        isLoading={isFetching}
        primary={{ key: "w", label: "Wickets", value: (r) => r.wickets }}
        columns={[
          { key: "m", label: "M", value: (r) => r.matchesPlayed },
          { key: "o", label: "Overs", value: (r) => getOverStr(r.totalBalls) },
          { key: "r", label: "Runs", value: (r) => r.runsConceded },
          { key: "bb", label: "Best", value: (r) => getBowlerBestSpellStr(r.bestSpell) },
          { key: "econ", label: "Econ", title: "runs given per over", value: (r) => (r.economy ? round(r.economy, 1) : "-") },
          { key: "sr", label: "SR", value: (r) => (r.strikeRate ? round(r.strikeRate, 1) : "-") },
          { key: "dots", label: "Dots", value: (r) => r.dots },
          { key: "md", label: "Maidens", value: (r) => r.maidens },
          { key: "3w", label: "3-fers", title: "3-wicket hauls", value: (r) => r.threeHauls },
          { key: "4w", label: "4-fers", title: "4-wicket hauls", value: (r) => r.fourHauls },
          { key: "5w", label: "5-fers", title: "5+ wicket hauls", value: (r) => r.fiveHauls },
          { key: "ht", label: "Hat-tricks", value: (r) => r.hattricks },
        ]}
      />
      <OverallBowlingRecords bowlingRecords={bowlingRecords} isFetching={isFetching} />
    </TabsContent>
  );
}

export default BowlingRecords;
