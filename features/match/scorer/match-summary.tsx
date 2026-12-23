import { Link } from "@tanstack/react-router";

import {
  ArrowLeft,
  Award,
  BarChart3,
  ClipboardList,
  LineChart,
  ListOrdered,
  Swords,
  Trophy,
  Undo2,
  Zap,
} from "lucide-react";

import { useStatsOpenContext } from "@/contexts/stats-open-context";
import { currentInnings, inningsLabel, isChasing, oversStr, resultOf, type MatchState } from "@/lib/scoring";
import { abbreviateEntity, calcBestPerformance, cn } from "@/lib/utils";
import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import type { MatchExtended } from "@/types";

import { isNotOut, matchPerformances } from "@/features/match/stats/performance";

import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import ShareCardButton from "./share-card-button";
import TargetInfo from "./target-info";
import CapBadge from "@/components/cap-badge";
import PointsGuide from "@/components/points-guide";

interface MatchSummaryProps {
  open: boolean;
  match: MatchExtended;
  state: MatchState;
  hasEnded: boolean;
  /** Undo the last ball (or resume a match ended early). Hidden when absent. */
  onUndo?: () => void;
  undoLabel?: string;
  /** Shown after a tie: play a(nother) super over to decide the match. */
  onSuperOver?: () => void;
}

function MatchSummary({ open, match, state, hasEnded, onUndo, undoLabel = "Undo", onSuperOver }: MatchSummaryProps) {
  const userRef = useUserRef();
  const ownerRef = useOwnerRef();
  const {
    handleShowScorecard,
    handleShowOverSummaries,
    handleShowPlayerRivalries,
    handleShowRunrateChart,
    handleShowWormChart,
  } = useStatsOpenContext();

  const result = resultOf(state, hasEnded);
  const performances = matchPerformances(match, state, hasEnded ? result : null);
  const potm = hasEnded ? calcBestPerformance({ playersPerformance: [...performances] })[0] : null;

  const top = (teamName: string, type: "batsman" | "bowler") =>
    performances
      .filter((p) => p.team === teamName && (type === "batsman" ? p.ballsFaced || p.runsScored : p.ballsBowled))
      .sort((a, b) =>
        type === "batsman"
          ? b.runsScored - a.runsScored || a.ballsFaced - b.ballsFaced
          : b.wicketsTaken - a.wicketsTaken || a.runConceded / a.ballsBowled - b.runConceded / b.ballsBowled,
      )
      .slice(0, 3);

  const [first] = state.innings;
  const live = currentInnings(state);
  const winnerId = result && result.winner !== -1 ? state.setup.teams[result.winner].id : null;

  const statLinks = [
    {
      label: "Scorecard",
      icon: ClipboardList,
      onClick: () => handleShowScorecard(true),
    },
    {
      label: "Over summaries",
      icon: ListOrdered,
      onClick: () => handleShowOverSummaries(true),
    },
    {
      label: "Run rate",
      icon: BarChart3,
      onClick: () => handleShowRunrateChart(true),
    },
    {
      label: "Worm chart",
      icon: LineChart,
      onClick: () => handleShowWormChart(true),
    },
    {
      label: "Rivalries",
      icon: Swords,
      onClick: () => handleShowPlayerRivalries(true),
    },
  ];

  return (
    <Dialog open={open}>
      <DialogContent removeCloseButton className="gap-0 overscroll-none p-0 sm:p-0">
        <DialogHeader className="flex-row items-center justify-between gap-2 space-y-0 border-b p-4 pr-4">
          <DialogTitle>Match Summary</DialogTitle>
          {onUndo && (
            <Button size="sm" variant="outline" onClick={onUndo} className="text-destructive">
              <Undo2 className="mr-1.5 size-4" />
              {undoLabel}
            </Button>
          )}
        </DialogHeader>

        <div className="space-y-4 p-4">
          {/* Scores and result */}
          <div className="rounded-xl border">
            <div className="divide-y">
              {state.innings.map((inn) => {
                const won = winnerId === inn.battingTeam.id;
                return (
                  <div key={inn.index} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <span
                      className={cn(
                        "flex min-w-0 items-center gap-1.5 truncate",
                        won ? "font-semibold" : "text-muted-foreground",
                      )}
                    >
                      {inn.battingTeam.name}
                      {won && <Trophy className="size-4 shrink-0 text-amber-500" />}
                    </span>
                    {inn.balls.length ? (
                      <span className="shrink-0 tabular-nums">
                        <span className={cn("text-lg font-bold", !won && "text-muted-foreground")}>
                          {inn.runs}/{inn.wickets}
                        </span>{" "}
                        <span className="text-xs text-muted-foreground">({oversStr(inn.legalBalls)})</span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Yet to bat</span>
                    )}
                  </div>
                );
              })}
              {state.superOvers.map((pair) => (
                <div
                  key={pair[0].index}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm text-muted-foreground"
                >
                  <span className="shrink-0 font-semibold">{inningsLabel(pair[0])}</span>
                  <span className="min-w-0 truncate text-right tabular-nums">
                    {pair
                      .map((inn) =>
                        inn.balls.length
                          ? `${abbreviateEntity(inn.battingTeam.name)} ${inn.runs}/${inn.wickets} (${oversStr(inn.legalBalls)})`
                          : `${abbreviateEntity(inn.battingTeam.name)} yet to bat`,
                      )
                      .join(" · ")}
                  </span>
                </div>
              ))}
            </div>
            <div className="rounded-b-xl bg-primary/5 px-3 py-2.5 text-center text-sm font-semibold text-primary">
              {hasEnded && result ? (
                result.text
              ) : isChasing(state) && state.target !== null ? (
                <TargetInfo
                  target={state.target}
                  ballsRemaining={live.maxBalls - live.legalBalls}
                  runs={live.runs}
                  curTeam={live.battingTeam.name}
                />
              ) : state.current >= 2 ? (
                `Match tied · ${inningsLabel(live)} in progress`
              ) : first.balls.length ? (
                "First innings in progress"
              ) : (
                "Yet to start"
              )}
            </div>
            {onSuperOver && (
              <div className="flex flex-col items-center gap-2 border-t px-3 py-3 text-center">
                <p className="text-sm text-muted-foreground">
                  Scores are level. Play a super over to decide it: one over and two wickets each side.
                </p>
                <Button size="sm" onClick={onSuperOver}>
                  <Zap className="mr-1.5 size-4" />
                  Play {state.superOvers.length ? "another " : ""}super over
                </Button>
              </div>
            )}
          </div>

          {potm && (
            <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
                <Award className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                  Player of the match
                </p>
                <p className="truncate font-semibold">
                  {potm.name}
                  <CapBadge playerId={potm.playerId} className="mx-1" />{" "}
                  <span className="text-sm font-normal text-muted-foreground">({abbreviateEntity(potm.team)})</span>
                </p>
                <p className="text-sm tabular-nums text-muted-foreground">
                  {!!potm.ballsFaced && (
                    <>
                      {potm.runsScored}
                      {isNotOut(state, potm.playerId) && "*"} ({potm.ballsFaced})
                    </>
                  )}
                  {!!potm.ballsBowled && !!potm.ballsFaced && " & "}
                  {!!potm.ballsBowled && (
                    <>
                      {potm.runConceded}/{potm.wicketsTaken} ({oversStr(potm.ballsBowled)})
                    </>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1 self-start">
                <span className="text-sm font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                  {potm.points} pts
                </span>
                <PointsGuide scope="match" />
              </div>
            </div>
          )}

          {/* Top performers per innings (super overs don't count) */}
          {state.innings.map((inn) => (
            <section key={inn.index}>
              <h3 className="mb-2 flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate font-semibold">{inn.battingTeam.name} innings</span>
                <span className="shrink-0 tabular-nums text-muted-foreground">
                  {inn.runs}/{inn.wickets} ({oversStr(inn.legalBalls)})
                </span>
              </h3>
              {!inn.balls.length ? (
                <p className="rounded-lg bg-muted/50 py-3 text-center text-sm text-muted-foreground">Yet to play</p>
              ) : (
                <div className="grid grid-cols-2 divide-x rounded-lg border text-sm">
                  <ul className="min-w-0 divide-y">
                    {top(inn.battingTeam.name, "batsman").map((p) => (
                      <li key={p.playerId} className="flex items-baseline justify-between gap-2 px-2.5 py-2">
                        <span className="flex min-w-0 items-center gap-1">
                          <span className="truncate">{p.name}</span>
                          <CapBadge playerId={p.playerId} />
                        </span>
                        <span className="shrink-0 tabular-nums">
                          <span className="font-semibold">
                            {p.runsScored}
                            {isNotOut(state, p.playerId) && "*"}
                          </span>
                          <span className="text-xs text-muted-foreground"> ({p.ballsFaced})</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                  <ul className="min-w-0 divide-y">
                    {top(inn.bowlingTeam.name, "bowler").map((p) => (
                      <li key={p.playerId} className="flex items-baseline justify-between gap-2 px-2.5 py-2">
                        <span className="flex min-w-0 items-center gap-1">
                          <span className="truncate">{p.name}</span>
                          <CapBadge playerId={p.playerId} />
                        </span>
                        <span className="shrink-0 tabular-nums">
                          <span className="font-semibold">
                            {p.runConceded}/{p.wicketsTaken}
                          </span>
                          <span className="text-xs text-muted-foreground"> ({oversStr(p.ballsBowled)})</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          ))}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {statLinks.map(({ label, icon: Icon, onClick }, i) => (
              <Button
                key={label}
                variant={i === 0 ? "default" : "outline"}
                size="sm"
                onClick={onClick}
                className={cn("justify-start", i === 0 && "col-span-2 justify-center sm:col-span-1 sm:justify-start")}
              >
                <Icon className="mr-2 size-4" />
                {label}
              </Button>
            ))}
          </div>
        </div>

        <div className="sticky bottom-0 grid grid-cols-2 gap-2 border-t bg-background p-4">
          <Link
            to="/matches"
            search={{ user: userRef ?? undefined }}
            className={buttonVariants({ variant: "secondary" })}
          >
            <ArrowLeft className="mr-2 size-4" /> Matches
          </Link>
          <ShareCardButton
            matchId={match.id}
            matchName={match.name}
            ownerRef={ownerRef}
            result={hasEnded ? result?.text : null}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default MatchSummary;
