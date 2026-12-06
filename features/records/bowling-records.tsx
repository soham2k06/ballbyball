"use client";

import { useState } from "react";

import { useRecords } from "@/api-hooks/use-records";
import { careerBowling } from "@/lib/scoring";
import { getBowlerBestSpellStr, getOverStr, round } from "@/lib/utils";
import { RecordsProps } from "@/types";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TabsContent } from "@/components/ui/tabs";

import OverallBowlingRecords from "./overall-bowling-records";
import RecordsSkeleton from "./records-skeleton";

function BowlingRecords({ date, matches }: RecordsProps) {
  const { records = [], isFetching } = useRecords({ matches, date });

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

  const [numRecordsToShow, setNumRecordsToShow] = useState(10);

  const recordsToShow = bowlingRecords.slice(0, numRecordsToShow);

  function handleShowAll() {
    setNumRecordsToShow(bowlingRecords.length);
  }

  return (
    <TabsContent value="wickets">
      {isFetching ? (
        <RecordsSkeleton title="Most Wickets" />
      ) : (
        <Card className="overflow-x-auto">
          <CardHeader>
            <CardTitle>Most Wickets</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="group bg-primary hover:bg-primary/90 [&>th]:text-center [&>th]:text-primary-foreground">
                  <TableHead className="!text-left">Pos</TableHead>
                  <TableHead className="sticky left-0 min-w-24 bg-primary !text-left transition-colors group-hover:bg-[#3d72ed]">
                    Player
                  </TableHead>
                  <TableHead>Wickets</TableHead>
                  <TableHead>Matches</TableHead>
                  <TableHead>Econ.</TableHead>
                  <TableHead>Best</TableHead>
                  <TableHead>SR</TableHead>
                  <TableHead>3W</TableHead>
                  <TableHead>4W</TableHead>
                  <TableHead>5W</TableHead>
                  <TableHead>Hattricks</TableHead>
                  <TableHead>Maidens</TableHead>
                  <TableHead>Dots</TableHead>
                  <TableHead>Overs</TableHead>
                  <TableHead>Runs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recordsToShow.length ? (
                  recordsToShow.map(
                    (
                      {
                        player,
                        matchesPlayed,
                        wickets,
                        bestSpell,
                        economy,
                        strikeRate,
                        maidens,
                        threeHauls,
                        fourHauls,
                        fiveHauls,
                        runsConceded,
                        totalBalls,
                        dots,
                        hattricks,
                      },
                      i,
                    ) => {
                      return (
                        <TableRow
                          key={player.id}
                          className="group hover:bg-secondary"
                        >
                          <TableCell>{i + 1}</TableCell>
                          <TableCell className="sticky left-0 bg-background duration-300 group-hover:bg-secondary">
                            {player.name}
                          </TableCell>
                          <TableCell className="bg-primary/5 text-center">
                            {wickets}
                          </TableCell>
                          <TableCell className="text-center">
                            {matchesPlayed}
                          </TableCell>
                          <TableCell className="text-center">
                            {economy ? round(economy, 1) : "-"}
                          </TableCell>
                          <TableCell className="text-center">
                            {getBowlerBestSpellStr(bestSpell)}
                          </TableCell>
                          <TableCell className="text-center">
                            {strikeRate ? round(strikeRate, 1) : "-"}
                          </TableCell>
                          <TableCell className="text-center">
                            {threeHauls}
                          </TableCell>
                          <TableCell className="text-center">
                            {fourHauls}
                          </TableCell>
                          <TableCell className="text-center">
                            {fiveHauls}
                          </TableCell>
                          <TableCell className="text-center">
                            {hattricks}
                          </TableCell>
                          <TableCell className="text-center">
                            {maidens}
                          </TableCell>
                          <TableCell className="text-center">{dots}</TableCell>
                          <TableCell className="text-center">
                            {getOverStr(totalBalls)}
                          </TableCell>
                          <TableCell className="text-center">
                            {runsConceded}
                          </TableCell>
                        </TableRow>
                      );
                    },
                  )
                ) : (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center">
                      No records found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
            <div className="flex flex-col">
              {bowlingRecords.length > numRecordsToShow && (
                <Button
                  className="mt-4 w-full max-w-sm self-center"
                  onClick={handleShowAll}
                >
                  Show all
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
      <OverallBowlingRecords
        bowlingRecords={bowlingRecords}
        isFetching={isFetching}
      />
    </TabsContent>
  );
}

export default BowlingRecords;
