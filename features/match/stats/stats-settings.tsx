import { useState } from "react";

import Image from "next/image";

import { BarChartBig, LineChart, ListOrdered, X } from "lucide-react";

import { useStatsOpenContext } from "@/contexts/stats-open-context";
import type { Scorer } from "@/lib/hooks/use-scorer";
import { oversStr } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import { SelectBatsman, SelectBowler } from "@/features/match/players-selection";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import { TypographyH2, TypographyP } from "@/components/ui/typography";

import FullOverSummary from "./full-over-summary";
import OverStats from "./over-stats";
import PlayerRivalries from "./player-rivalries";
import StatsDrawerHeader from "./stats-drawer-header";
import TeamSelect from "./team-select";
import UpdateTeamPlayersDialog from "./update-team-players";
import WormChart from "./worm-chart";

interface StatsAndSettingsProps {
  match: MatchExtended;
  scorer: Scorer;
  readOnly?: boolean;
}

function StatsAndSettings({ match, scorer, readOnly }: StatsAndSettingsProps) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const {
    showRunrateChart,
    showOverSummaries,
    showWormChart,
    showDetails,
    setShowDetails,
    showPlayerRivalries,
    handleShowOverSummaries,
    handleShowPlayerRivalries,
    handleShowRunrateChart,
    handleShowWormChart,
  } = useStatsOpenContext();

  const [manual, setManual] = useState<"batsmen" | "bowler" | null>(null);
  const [updatePlayersTeamIndex, setUpdatePlayersTeamIndex] = useState<0 | 1 | null>(null);

  const { state, data, actions } = scorer;
  const inn = state.innings[state.current];
  const [selected, setSelected] = useState(String(state.current));
  const selectedInnings = state.innings[Number(selected) as 0 | 1];
  const inningsOptions = state.innings.map((i) => ({ id: String(i.index), name: i.battingTeam.name }));

  const names = new Map(match.teams.flatMap((t) => t.players).map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? "Unknown";

  const notOut = inn.battingTeam.playerIds.filter((id) => !inn.outIds.includes(id));
  const canEditLineup = !readOnly && !state.isOver;

  const [first, second] = state.innings;

  return (
    <>
      <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen} direction="right">
        <DrawerTrigger asChild>
          <Button className="w-full">Stats & Settings</Button>
        </DrawerTrigger>
        <DrawerContent direction="right" className="p-2">
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-4"
            onClick={() => setIsDrawerOpen(false)}
          >
            <X className="size-5" />
          </Button>
          <DrawerHeader className="text-left">
            <TypographyH2 className="text-2xl font-semibold tracking-tighter">Stats & Settings</TypographyH2>
          </DrawerHeader>
          {canEditLineup && (
            <>
              <TypographyP className="mb-2 text-sm font-bold uppercase text-muted-foreground">
                Manual Selection
              </TypographyP>
              <Button className="mb-2 w-full space-x-2" onClick={() => setManual("batsmen")}>
                <Image src="/icons/bat.png" alt="bat icon" width={24} height={24} className="invert dark:invert-0" />
                <span>Select Batsman</span>
              </Button>
              <Button className="w-full space-x-2" onClick={() => setManual("bowler")}>
                <Image src="/icons/ball.png" alt="ball icon" width={24} height={24} className="invert dark:invert-0" />
                <span>Select Bowler</span>
              </Button>
              <TypographyP className="mb-2 mt-4 text-sm font-bold uppercase text-muted-foreground">
                Team Players
              </TypographyP>
              <div className="mb-2 space-y-2">
                {match.teams.map((team, i) => (
                  <Button
                    key={team.id}
                    className="w-full"
                    variant="outline"
                    onClick={() => setUpdatePlayersTeamIndex(i as 0 | 1)}
                  >
                    {team.name}
                  </Button>
                ))}
              </div>
            </>
          )}
          <TypographyP className="mb-2 text-sm font-bold uppercase text-muted-foreground">Stats</TypographyP>
          <div className="space-y-2">
            <Button className="w-full space-x-2" onClick={() => handleShowWormChart(true)}>
              <LineChart />
              <span>Worm Chart</span>
            </Button>
            <Button className="w-full space-x-2" onClick={() => handleShowRunrateChart(true)}>
              <BarChartBig /> <span>Run rate chart</span>
            </Button>
            <Button className="w-full space-x-2" onClick={() => handleShowOverSummaries(true)}>
              <ListOrdered />
              <span>Over Summaries</span>
            </Button>
          </div>
        </DrawerContent>
      </Drawer>

      {manual === "batsmen" && notOut.length > 0 && (
        <SelectBatsman
          open
          teamName={inn.battingTeam.name}
          players={inn.battingTeam.playerIds.map((id) => ({
            id,
            name: nameOf(id),
            disabled: inn.outIds.includes(id),
            note: inn.outIds.includes(id) ? "Out" : undefined,
          }))}
          count={Math.min(2, notOut.length)}
          positions={["Striker", "Non-striker"]}
          initial={[data.lineup.strikerId, data.lineup.nonStrikerId].filter((x): x is string => !!x)}
          onSubmit={(ids) => {
            if (actions.setBatsmen(ids[0] ?? null, ids[1] ?? null)) {
              setManual(null);
              setIsDrawerOpen(false);
            }
          }}
          onClose={() => setManual(null)}
        />
      )}
      {manual === "bowler" && (
        <SelectBowler
          open
          teamName={inn.bowlingTeam.name}
          players={inn.bowlingTeam.playerIds.map((id) => ({ id, name: nameOf(id) }))}
          initial={data.lineup.bowlerId}
          onSubmit={(id) => {
            if (actions.selectBowler(id)) {
              setManual(null);
              setIsDrawerOpen(false);
            }
          }}
          onClose={() => setManual(null)}
        />
      )}

      {updatePlayersTeamIndex !== null && (
        <UpdateTeamPlayersDialog
          open
          setOpen={(v) => !v && setUpdatePlayersTeamIndex(null)}
          team={match.teams[updatePlayersTeamIndex]}
        />
      )}

      {/* Run rate chart */}
      <Drawer open={showRunrateChart} onOpenChange={handleShowRunrateChart}>
        <DrawerContent>
          <div className="mx-auto w-full max-w-7xl">
            <StatsDrawerHeader
              value={selected}
              onChange={setSelected}
              options={inningsOptions}
              runRate={selectedInnings.runRate}
            />
            <OverStats balls={selectedInnings.balls} totalOvers={match.overs} runRate={selectedInnings.runRate} />
          </div>
        </DrawerContent>
      </Drawer>

      {/* Over summaries */}
      <Drawer open={showOverSummaries} onOpenChange={handleShowOverSummaries}>
        <DrawerContent>
          <DrawerHeader className="relative mb-2 flex items-center justify-between gap-2 pb-4 pt-6">
            <DrawerTitle className="text-xl">
              <span className={cn({ "sr-only": !selectedInnings.runRate })}>CRR: {selectedInnings.runRate}</span>
            </DrawerTitle>
            <div className="flex gap-2">
              <div className="flex items-center gap-1">
                <Checkbox id="showDetails" checked={showDetails} onCheckedChange={() => setShowDetails(!showDetails)} />
                <Label htmlFor="showDetails">Details</Label>
              </div>
              <TeamSelect value={selected} onChange={setSelected} options={inningsOptions} />
            </div>
          </DrawerHeader>
          <FullOverSummary balls={selectedInnings.balls} showDetails={showDetails} nameOf={nameOf} />
        </DrawerContent>
      </Drawer>

      {/* Worm chart */}
      <Drawer open={showWormChart} onOpenChange={handleShowWormChart}>
        <DrawerContent>
          <DrawerHeader className="mb-2 pb-4 pt-6">
            <DrawerTitle className="space-x-4 text-center text-2xl">
              {state.innings.map((i) => (
                <span key={i.index} className="text-sm text-muted-foreground">
                  {i.battingTeam.name} {i.runs}/{i.wickets} ({oversStr(i.legalBalls)})
                </span>
              ))}
            </DrawerTitle>
          </DrawerHeader>
          <WormChart
            innings={[first.balls, second.balls]}
            teams={[first.battingTeam, second.battingTeam]}
            totalOvers={match.overs}
          />
        </DrawerContent>
      </Drawer>

      {/* Player Rivalries */}
      <Drawer open={showPlayerRivalries} onOpenChange={handleShowPlayerRivalries}>
        <DrawerContent className="h-[85dvh]">
          <DrawerHeader className="mx-auto w-full max-w-3xl px-4 pb-3 pt-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <DrawerTitle className="text-lg">Rivalries</DrawerTitle>
              <TeamSelect value={selected} onChange={setSelected} options={inningsOptions} />
            </div>
            <DrawerDescription>Every batter vs bowler match-up. Tap one for details.</DrawerDescription>
          </DrawerHeader>
          <PlayerRivalries balls={selectedInnings.balls} nameOf={nameOf} />
        </DrawerContent>
      </Drawer>
    </>
  );
}

export default StatsAndSettings;
