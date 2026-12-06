import { useStatsOpenContext } from "@/contexts/stats-open-context";
import type { Scorer } from "@/lib/hooks/use-scorer";
import { abbreviateEntity } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import Scorecard from "@/features/match/player-scores/scorecard";


import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

import StatsAndSettings from "./stats-settings";

interface ToolsProps {
  match: MatchExtended;
  scorer: Scorer;
  readOnly?: boolean;
}

function Tools({ match, scorer, readOnly }: ToolsProps) {
  const { showScorecard, handleShowScorecard } = useStatsOpenContext();
  const short = (name: string) => (name.length > 10 ? abbreviateEntity(name) : name);
  const [first, second] = scorer.state.innings;

  return (
    <div className="flex w-full items-center gap-2 text-lg text-muted-foreground">
      <StatsAndSettings match={match} scorer={scorer} readOnly={readOnly} />
      <Drawer open={showScorecard} onOpenChange={handleShowScorecard}>
        <DrawerTrigger asChild>
          <Button className="w-full">Scorecard</Button>
        </DrawerTrigger>
        <DrawerContent className="h-[92dvh] overflow-y-hidden">
          <DrawerHeader className="pb-2 sm:py-3">
            <DrawerTitle className="text-center text-lg">
              {short(first.battingTeam.name)} vs {short(second.battingTeam.name)}
            </DrawerTitle>
          </DrawerHeader>
          <Scorecard match={match} state={scorer.state} />
        </DrawerContent>
      </Drawer>
    </div>
  );
}

export default Tools;
