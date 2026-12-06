import { BarChart3, ListOrdered } from "lucide-react";

import { isLegal, isTeamWicket, splitOvers, teamRuns } from "@/lib/scoring";

import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";

import BallSummary, { type BallView } from "../scorer/ball-summary";

import { NoBallsYet } from "./full-over-summary";
import OverStats from "./over-stats";

/** Extras plus quick links to the run rate chart and over list (instant scorer). */
function FooterSummary({ extras, runRate, balls }: { extras: number; runRate: number; balls: BallView[] }) {
  const overs = splitOvers(balls);
  const last = overs.length - 1;

  return (
    <div className="flex w-full items-center justify-between gap-2 rounded-xl border bg-card py-1.5 pl-3 pr-1.5 text-sm">
      <span className="text-muted-foreground">
        Extras <span className="font-semibold tabular-nums text-foreground">{extras}</span>
      </span>

      <div className="flex gap-1">
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1.5">
              <BarChart3 className="size-4" />
              Run rate
            </Button>
          </DrawerTrigger>
          <DrawerContent>
            <DrawerHeader className="mx-auto w-full max-w-3xl px-4 pb-3 pt-4 text-left">
              <DrawerTitle className="text-lg">Run rate</DrawerTitle>
              <DrawerDescription className="tabular-nums">CRR {runRate.toFixed(2)} · dashed line</DrawerDescription>
            </DrawerHeader>
            <div className="pb-4">
              <OverStats balls={balls} runRate={runRate} />
            </div>
          </DrawerContent>
        </Drawer>
        <Drawer>
          <DrawerTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-1.5">
              <ListOrdered className="size-4" />
              Overs
            </Button>
          </DrawerTrigger>
          <DrawerContent className="max-h-[92dvh]">
            <DrawerHeader className="mx-auto w-full max-w-3xl px-4 pb-3 pt-4 text-left">
              <DrawerTitle className="text-lg">Over summaries</DrawerTitle>
              <DrawerDescription>Latest over first</DrawerDescription>
            </DrawerHeader>
            {overs.length > 0 ? (
              <ul className="mx-auto min-h-0 w-full max-w-3xl flex-1 space-y-2 overflow-y-auto px-4 pb-6">
                {overs
                  .map((over, i) => ({ over, i }))
                  .reverse()
                  .map(({ over, i }) => {
                    const runs = over.reduce((a, b) => a + teamRuns(b), 0);
                    const wickets = over.filter(isTeamWicket).length;
                    const inProgress = i === last && over.filter(isLegal).length < 6;
                    return (
                      <li key={i} className="flex items-center gap-3 rounded-xl border bg-card p-3">
                        <div className="w-16 shrink-0">
                          <p className="text-sm font-semibold">Over {i + 1}</p>
                          <p className="text-xs tabular-nums text-muted-foreground">
                            {inProgress ? "in progress" : `${runs}/${wickets}`}
                          </p>
                        </div>
                        <ul className="flex flex-wrap items-center gap-1.5">
                          {over.map((ball, ballI) => (
                            <BallSummary key={ballI} ball={ball} size="sm" />
                          ))}
                        </ul>
                      </li>
                    );
                  })}
              </ul>
            ) : (
              <NoBallsYet />
            )}
          </DrawerContent>
        </Drawer>
      </div>
    </div>
  );
}

export default FooterSummary;
