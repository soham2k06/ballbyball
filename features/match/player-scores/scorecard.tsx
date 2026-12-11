import { useState } from "react";

import { useSwipeSelect } from "@/lib/hooks/use-swipe";
import { oversStr, type MatchState } from "@/lib/scoring";
import type { MatchExtended } from "@/types";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { BattingCard, BowlingCard, InningsHeader, PartnershipsCard } from "./score";

interface ScorecardProps {
  match: MatchExtended;
  state: MatchState;
}

function Scorecard({ match, state }: ScorecardProps) {
  const players = new Map(match.teams.flatMap((t) => t.players).map((p) => [p.id, p.name]));
  const nameOf = (id: string) => players.get(id) ?? "Unknown";

  const tabs = state.innings.map((inn) => {
    const roster = match.teams.find((t) => t.id === inn.battingTeam.id)?.players ?? [];
    return {
      id: String(inn.index),
      name: inn.battingTeam.name,
      score: inn.balls.length ? `${inn.runs}/${inn.wickets} (${oversStr(inn.legalBalls)})` : "Yet to bat",
      content: inn.balls.length ? (
        <div className="pb-6">
          <InningsHeader innings={inn} />
          <BattingCard innings={inn} nameOf={nameOf} players={roster} />
          <BowlingCard innings={inn} nameOf={nameOf} />
          <PartnershipsCard innings={inn} nameOf={nameOf} />
        </div>
      ) : (
        <p className="py-12 text-center text-sm text-muted-foreground">
          {inn.battingTeam.name} haven&apos;t batted yet.
        </p>
      ),
    };
  });

  const [tab, setTab] = useState(String(state.current));
  const swipe = useSwipeSelect(tabs.map((t) => t.id), tab, setTab);

  return (
    <Tabs value={tab} onValueChange={setTab} className="min-h-0 flex-1 overflow-y-auto" {...swipe}>
      <div className="sticky top-0 z-10 mx-auto w-full max-w-3xl bg-background px-3 pb-2">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 p-1">
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              className="flex min-w-0 flex-col items-stretch gap-0.5 px-2 py-1.5"
            >
              <span className="truncate text-sm font-semibold">{tab.name}</span>
              <span className="text-xs font-normal tabular-nums text-muted-foreground">
                {tab.score}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id} className="mx-auto mt-0 w-full max-w-3xl px-1 sm:px-3">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export default Scorecard;
