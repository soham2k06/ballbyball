import type { MatchState } from "@/lib/scoring";
import type { MatchExtended } from "@/types";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { BattingCard, BowlingCard } from "./score";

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
      content: (
        <div className="space-y-2">
          <BattingCard innings={inn} nameOf={nameOf} players={roster} />
          <BowlingCard innings={inn} nameOf={nameOf} />
        </div>
      ),
    };
  });

  return (
    <Tabs defaultValue={String(state.current)} className="h-full overflow-y-auto">
      <div className="sticky top-0 z-10 mx-auto w-full max-w-7xl bg-background pb-2 max-[1300px]:px-2">
        <TabsList className="divide-x divide-foreground/40 px-0 max-sm:w-full">
          {tabs.map((tab) => (
            <div className="px-1 max-sm:w-1/2 sm:min-w-32" key={tab.id}>
              <TabsTrigger value={tab.id} className="w-full px-2 text-sm font-semibold">
                <p className="w-full truncate">{tab.name}</p>
              </TabsTrigger>
            </div>
          ))}
        </TabsList>
      </div>
      {tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id} className="mx-auto h-full w-full max-w-7xl">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export default Scorecard;
