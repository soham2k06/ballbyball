import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { useStatsOpenContext } from "@/contexts/stats-open-context";
import { oversStr, resultOf, type MatchState } from "@/lib/scoring";
import { abbreviateEntity, calcBestPerformance, cn } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import { isNotOut, matchPerformances } from "@/features/match/stats/performance";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";

import TargetInfo from "./target-info";

interface MatchSummaryProps {
  open: boolean;
  match: MatchExtended;
  state: MatchState;
  hasEnded: boolean;
  /** Undo the last ball (or resume a match ended early). Hidden when absent. */
  onUndo?: () => void;
  undoLabel?: string;
}

function MatchSummary({ open, match, state, hasEnded, onUndo, undoLabel = "Undo" }: MatchSummaryProps) {
  const userRef = useSearchParams().get("user");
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

  const [first, second] = state.innings;

  return (
    <Dialog open={open}>
      <DialogContent removeCloseButton className="max-h-[92%] overflow-y-auto overscroll-none">
        <DialogHeader className="w-full flex-row items-center justify-between border-b pb-6">
          <DialogTitle>Match Summary</DialogTitle>
          {onUndo && (
            <Button variant="destructive" onClick={onUndo}>
              {undoLabel}
            </Button>
          )}
        </DialogHeader>

        <div className="flex justify-between gap-2">
          {state.innings.map((inn, i) => (
            <div key={inn.index} className={cn("flex flex-col justify-between", { "items-end": i === 1 })}>
              <h4 className="text-lg font-semibold">{inn.battingTeam.name}</h4>
              <p>
                {inn.runs}/{inn.wickets} ({oversStr(inn.legalBalls)})
              </p>
            </div>
          ))}
        </div>
        {hasEnded && result ? (
          <p className="text-center font-medium">{result.text}</p>
        ) : state.current === 1 && state.target !== null ? (
          <TargetInfo
            target={state.target}
            ballsRemaining={second.maxBalls - second.legalBalls}
            runs={second.runs}
            curTeam={second.battingTeam.name}
          />
        ) : (
          <p className="text-center font-medium">
            {first.balls.length ? "First innings in progress" : "Yet to start"}
          </p>
        )}
        {potm && (
          <>
            <Separator className="my-2" />
            <div className="rounded-md bg-muted p-2">
              <h4 className="mb-1 text-xs font-bold uppercase text-muted-foreground">Player of the Match</h4>
              <p>
                <strong>{potm.name}</strong> ({abbreviateEntity(potm.team)}) ·{" "}
                {!!potm.ballsBowled && (
                  <>
                    {potm.wicketsTaken}/{potm.runConceded} ({oversStr(potm.ballsBowled)})
                  </>
                )}
                {!!potm.ballsBowled && !!potm.ballsFaced && " & "}
                {!!potm.ballsFaced && (
                  <>
                    {potm.runsScored}
                    {isNotOut(state, potm.playerId) && "*"} ({potm.ballsFaced})
                  </>
                )}
              </p>
            </div>
          </>
        )}

        <ul className="space-y-2">
          {state.innings.map((inn) => {
            const header = (
              <span className="custom-divider text-sm">
                {abbreviateEntity(inn.battingTeam.name)} · {inn.runs}/{inn.wickets} ({oversStr(inn.legalBalls)})
              </span>
            );
            if (!inn.balls.length)
              return (
                <div key={inn.index}>
                  {header}
                  <p className="mt-2 text-center text-sm text-muted-foreground">Yet to play</p>
                </div>
              );
            return (
              <div key={inn.index}>
                {header}
                <div className="flex justify-between">
                  <ul className="space-y-2">
                    {top(inn.battingTeam.name, "batsman").map((p) => (
                      <li key={p.playerId}>
                        <h4>{p.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          {p.runsScored}
                          {isNotOut(state, p.playerId) && "*"} ({p.ballsFaced})
                        </p>
                      </li>
                    ))}
                  </ul>
                  <ul className="space-y-2 text-right">
                    {top(inn.bowlingTeam.name, "bowler").map((p) => (
                      <li key={p.playerId}>
                        <h4>{p.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          {p.wicketsTaken}/{p.runConceded} ({oversStr(p.ballsBowled)})
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
        </ul>

            <Separator className="my-2" />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => handleShowScorecard(true)}>
                Scorecard
              </Button>
              <Button size="sm" onClick={() => handleShowRunrateChart(true)}>
                Run rate chart
              </Button>
              <Button size="sm" onClick={() => handleShowWormChart(true)}>
                Worm Chart
              </Button>
              <Button size="sm" onClick={() => handleShowOverSummaries(true)}>
                Over summaries
              </Button>
              <Button size="sm" onClick={() => handleShowPlayerRivalries(true)}>
                Player rivalries
              </Button>
            </div>
            <Separator className="my-2" />
            <Button
              className="sticky bottom-0 w-full"
              asChild
              variant="secondary"
            >
              <Link href={`/matches${userRef ? `?user=${userRef}` : ""}`}>
                Back & Finish
              </Link>
            </Button>
      </DialogContent>
    </Dialog>
  );
}

export default MatchSummary;
