import { useEffect, useState } from "react";

import {
  BarChartBig,
  ChevronRight,
  LineChart,
  ListOrdered,
  Settings2,
  Smartphone,
  Swords,
  Users,
  X,
} from "lucide-react";

import { track } from "@/lib/analytics";
import type { AnalyticsEvents } from "@/lib/analytics/events";
import { useStatsOpenContext } from "@/contexts/stats-open-context";
import { haptic, hapticsEnabled, setHapticsEnabled } from "@/lib/haptics";
import { useSwipeSelect } from "@/lib/hooks/use-swipe";
import type { Scorer } from "@/lib/hooks/use-scorer";
import { currentInnings, oversStr, round } from "@/lib/scoring";
import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import { shareUrl } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

import FullOverSummary from "./full-over-summary";
import LineupDialogs, { type LineupEdit } from "./lineup-dialogs";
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

function SettingsGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="px-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        {label}
      </h3>
      <div className="divide-y overflow-hidden rounded-xl border">
        {children}
      </div>
    </section>
  );
}

function SettingsRow({
  icon,
  title,
  subtitle,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        {subtitle && (
          <span className="block truncate text-xs text-muted-foreground">
            {subtitle}
          </span>
        )}
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

function HapticsRow() {
  const [on, setOn] = useState(true);
  useEffect(() => setOn(hapticsEnabled()), []);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => {
        setHapticsEnabled(!on);
        setOn(!on);
        if (!on) haptic("tap");
      }}
      className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/60"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
        <Smartphone className="size-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">Haptics</span>
        <span className="block truncate text-xs text-muted-foreground">Vibrate on every ball</span>
      </span>
      <span
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors",
          on ? "bg-primary" : "bg-muted-foreground/30",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-4 rounded-full bg-background shadow transition-transform",
            on ? "translate-x-[18px]" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}

function StatsAndSettings({ match, scorer, readOnly }: StatsAndSettingsProps) {
  const ownerRef = useOwnerRef();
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

  const [manual, setManual] = useState<LineupEdit | null>(null);
  const [updatePlayersTeamIndex, setUpdatePlayersTeamIndex] = useState<
    0 | 1 | null
  >(null);

  const { state, data } = scorer;
  const inn = currentInnings(state);
  // The stats drawers cover the match's two innings; super overs are on the scorecard.
  const [selected, setSelected] = useState(String(Math.min(state.current, 1)));
  const selectedInnings = state.innings[Number(selected) as 0 | 1];
  const inningsOptions = state.innings.map((i) => ({
    id: String(i.index),
    name: i.battingTeam.name,
  }));
  // Swiping sideways on a stats drawer flips between the two innings.
  const swipe = useSwipeSelect(inningsOptions.map((o) => o.id), selected, setSelected);

  const names = new Map(
    match.teams.flatMap((t) => t.players).map((p) => [p.id, p.name]),
  );
  const nameOf = (id: string) => names.get(id) ?? "Unknown";

  const canEditLineup = !readOnly && !state.isOver;

  const [first, second] = state.innings;

  const atCrease = [data.lineup.strikerId, data.lineup.nonStrikerId]
    .filter((x): x is string => !!x)
    .map((id) => `${nameOf(id)}${id === data.lineup.strikerId ? "*" : ""}`)
    .join(", ");

  const openStat =
    (stat: AnalyticsEvents["match_stat_opened"]["stat"], show: (o: boolean) => void) => () => {
      track("match_stat_opened", { stat });
      show(true);
    };

  return (
    <>
      <Drawer
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
        swipeDirection="right"
      >
        <DrawerTrigger
          render={<Button variant="outline" className="h-10 w-full gap-2 rounded-xl" />}
        >
          <Settings2 className="size-4" />
          Stats & Settings
        </DrawerTrigger>
        <DrawerContent className="w-80 max-w-[88vw]">
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden">
            <DrawerHeader className="flex shrink-0 flex-row items-start justify-between gap-2 space-y-0 border-b p-4 text-left">
              <div className="min-w-0 space-y-0.5">
                <DrawerTitle className="text-lg">Stats & Settings</DrawerTitle>
                <DrawerDescription className="truncate">
                  {inn.battingTeam.name} {inn.runs}/{inn.wickets} (
                  {oversStr(inn.legalBalls)})
                </DrawerDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0"
                aria-label="Close"
                onClick={() => setIsDrawerOpen(false)}
              >
                <X className="size-5" />
              </Button>
            </DrawerHeader>

            <div className="space-y-5 p-4">
              {canEditLineup && (
                <>
                  <SettingsGroup label="At the crease">
                    <SettingsRow
                      icon={
                        <img
                          src="/icons/bat.png"
                          alt=""
                          width={18}
                          height={18}
                          className="dark:invert"
                        />
                      }
                      title="Batters"
                      subtitle={atCrease || "None selected"}
                      onClick={() => setManual("batsmen")}
                    />
                    <SettingsRow
                      icon={
                        <img
                          src="/icons/ball.png"
                          alt=""
                          width={18}
                          height={18}
                          className="dark:invert"
                        />
                      }
                      title="Bowler"
                      subtitle={
                        data.lineup.bowlerId
                          ? nameOf(data.lineup.bowlerId)
                          : "None selected"
                      }
                      onClick={() => setManual("bowler")}
                    />
                  </SettingsGroup>
                  <SettingsGroup label="Squads">
                    {match.teams.map((team, i) => (
                      <SettingsRow
                        key={team.id}
                        icon={<Users className="size-[18px]" />}
                        title={team.name}
                        subtitle={`${team.players.length} player${team.players.length === 1 ? "" : "s"} · tap to edit`}
                        onClick={() => setUpdatePlayersTeamIndex(i as 0 | 1)}
                      />
                    ))}
                  </SettingsGroup>
                  <SettingsGroup label="Preferences">
                    <HapticsRow />
                  </SettingsGroup>
                </>
              )}
              <SettingsGroup label="Stats">
                <SettingsRow
                  icon={<ListOrdered className="size-[18px]" />}
                  title="Over summaries"
                  subtitle="Every over, ball by ball"
                  onClick={openStat("over_summaries", handleShowOverSummaries)}
                />
                <SettingsRow
                  icon={<LineChart className="size-[18px]" />}
                  title="Worm chart"
                  subtitle="Both innings, run by run"
                  onClick={openStat("worm_chart", handleShowWormChart)}
                />
                <SettingsRow
                  icon={<BarChartBig className="size-[18px]" />}
                  title="Run rate"
                  subtitle="Runs and wickets per over"
                  onClick={openStat("run_rate", handleShowRunrateChart)}
                />
                <SettingsRow
                  icon={<Swords className="size-[18px]" />}
                  title="Rivalries"
                  subtitle="Batter vs bowler match-ups"
                  onClick={openStat("rivalries", handleShowPlayerRivalries)}
                />
              </SettingsGroup>
            </div>
          </div>

          {/* Rendered inside the drawer so closing them never counts as a click/focus outside it. */}
          <LineupDialogs editing={manual} scorer={scorer} nameOf={nameOf} onClose={() => setManual(null)} />

          {updatePlayersTeamIndex !== null && (
            <UpdateTeamPlayersDialog
              open
              setOpen={(v) => !v && setUpdatePlayersTeamIndex(null)}
              team={match.teams[updatePlayersTeamIndex]}
            />
          )}
        </DrawerContent>
      </Drawer>

      {/* Run rate chart */}
      <Drawer open={showRunrateChart} onOpenChange={handleShowRunrateChart}>
        <DrawerContent {...swipe}>
          <div className="mx-auto w-full max-w-7xl pb-4">
            <StatsDrawerHeader
              title="Run rate"
              description={
                selectedInnings.balls.length
                  ? `CRR ${round(selectedInnings.runRate)} · dashed line`
                  : "No balls yet"
              }
              value={selected}
              onChange={setSelected}
              options={inningsOptions}
            />
            <OverStats
              balls={selectedInnings.balls}
              totalOvers={match.overs}
              runRate={selectedInnings.runRate}
            />
          </div>
        </DrawerContent>
      </Drawer>

      {/* Over summaries */}
      <Drawer open={showOverSummaries} onOpenChange={handleShowOverSummaries}>
        <DrawerContent className="max-h-[92dvh]" {...swipe}>
          <StatsDrawerHeader
            title="Over summaries"
            description={
              selectedInnings.balls.length
                ? `${selectedInnings.runs}/${selectedInnings.wickets} (${oversStr(selectedInnings.legalBalls)}) · CRR ${round(selectedInnings.runRate)}`
                : "No balls yet"
            }
            value={selected}
            onChange={setSelected}
            options={inningsOptions}
          />
          <div className="mx-auto w-full max-w-3xl px-4 pb-2">
            <TeamSelect
              stretch
              value={showDetails ? "details" : "overs"}
              onChange={(v) => setShowDetails(v === "details")}
              options={[
                { id: "overs", name: "Overs" },
                { id: "details", name: "Ball by ball" },
              ]}
            />
          </div>
          <FullOverSummary
            balls={selectedInnings.balls}
            showDetails={showDetails}
            inningsOver={selectedInnings.isComplete}
            nameOf={nameOf}
            chase={
              selectedInnings.index === 1 && (second.balls.length > 0 || first.isComplete)
                ? {
                    target: first.runs + 1,
                    maxBalls: selectedInnings.maxBalls,
                    maxWickets: selectedInnings.maxWickets,
                    chasingTeamName: selectedInnings.battingTeam.name,
                    firstInnings: { teamName: first.battingTeam.name, balls: first.balls },
                  }
                : null
            }
          />
        </DrawerContent>
      </Drawer>

      {/* Worm chart */}
      <Drawer open={showWormChart} onOpenChange={handleShowWormChart}>
        <DrawerContent>
          <DrawerHeader className="mx-auto w-full max-w-3xl px-4 pb-3 pt-4 text-left">
            <DrawerTitle className="text-lg">Worm chart</DrawerTitle>
            <DrawerDescription className="flex flex-wrap gap-x-3 tabular-nums">
              {state.innings.map((i) => (
                <span key={i.index}>
                  {i.battingTeam.name} {i.runs}/{i.wickets} (
                  {oversStr(i.legalBalls)})
                </span>
              ))}
            </DrawerDescription>
          </DrawerHeader>
          <WormChart
            innings={[first.balls, second.balls]}
            teams={[first.battingTeam, second.battingTeam]}
            totalOvers={match.overs}
          />
        </DrawerContent>
      </Drawer>

      {/* Player Rivalries */}
      <Drawer
        open={showPlayerRivalries}
        onOpenChange={handleShowPlayerRivalries}
      >
        <DrawerContent className="h-[85dvh]" {...swipe}>
          <DrawerHeader className="mx-auto w-full max-w-3xl px-4 pb-3 pt-4 text-left">
            <div className="flex items-center justify-between gap-2">
              <DrawerTitle className="text-lg">Rivalries</DrawerTitle>
              <TeamSelect
                value={selected}
                onChange={setSelected}
                options={inningsOptions}
              />
            </div>
            <DrawerDescription>
              Every batter vs bowler match-up. Tap one for details.
            </DrawerDescription>
          </DrawerHeader>
          <PlayerRivalries
            balls={selectedInnings.balls}
            nameOf={nameOf}
            shareUrl={shareUrl(`/match/${match.id}`, ownerRef)}
          />
        </DrawerContent>
      </Drawer>
    </>
  );
}

export default StatsAndSettings;
