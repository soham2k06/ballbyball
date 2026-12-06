import { isLegal, oversStr, runRate, WICKET_META, type Ball } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import BallSummary from "../scorer/ball-summary";

import { overSummaries } from "./utils";

export function NoBallsYet() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-1 p-6 text-center">
      <p className="font-semibold">No balls bowled yet</p>
      <p className="text-sm text-muted-foreground">Overs will show up here as you score.</p>
    </div>
  );
}

function FullOverSummary({
  balls,
  showDetails,
  nameOf,
}: {
  /** Balls of one innings. */
  balls: Ball[];
  showDetails: boolean;
  nameOf: (id: string) => string;
}) {
  if (!balls.length) return <NoBallsYet />;

  const summaries = overSummaries(balls, nameOf);
  const last = summaries.length - 1;

  return (
    // Latest over first: that's the one a scorer usually wants to check.
    <ul className="mx-auto min-h-0 w-full max-w-3xl flex-1 space-y-3 overflow-y-auto px-4 pb-6 pt-1">
      {summaries
        .map((summary, i) => ({ summary, inProgress: i === last && summary.balls.filter((b) => isLegal(b.ball)).length < 6 }))
        .reverse()
        .map(({ summary, inProgress }) => {
          const { overScore, teamScore } = summary;
          const bowler = summary.bowler[0];
          return (
            <li key={summary.number} className="overflow-hidden rounded-xl border bg-card">
              <div className="flex items-start justify-between gap-3 px-3 pt-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold">
                    Over {summary.number}
                    {inProgress && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                        In progress
                      </span>
                    )}
                  </p>
                  {bowler && <p className="truncate text-xs text-muted-foreground">{bowler.name}</p>}
                </div>
                <p className="shrink-0 text-right tabular-nums">
                  <span className="text-lg font-bold">{overScore.runs}</span>
                  <span className="text-xs text-muted-foreground"> run{overScore.runs === 1 ? "" : "s"}</span>
                  {overScore.wickets > 0 && (
                    <span className="ml-1.5 rounded-full bg-destructive/15 px-1.5 py-0.5 text-[11px] font-semibold text-destructive">
                      {overScore.wickets}W
                    </span>
                  )}
                </p>
              </div>

              {showDetails ? (
                <ul className="mt-2 divide-y">
                  {summary.balls.map(({ ball, overStr, batsman, bowler: by, fielder }, i) => (
                    <li key={i} className="flex items-center gap-3 px-3 py-2">
                      <span className="w-7 shrink-0 text-xs tabular-nums text-muted-foreground">{overStr}</span>
                      <BallSummary ball={ball} size="sm" radius="sm" />
                      <p className="min-w-0 text-sm">
                        <span className="text-muted-foreground">{by} to </span>
                        {batsman}
                        {ball.wicket && (
                          <span className="block text-xs font-medium text-destructive">
                            {WICKET_META[ball.wicket.kind].label}
                            {ball.wicket.playerOutId !== ball.batsmanId &&
                              ` (${ball.wicket.playerOutId === ball.nonStrikerId ? "non-striker" : "other"})`}
                            {fielder && ball.wicket.kind !== "CAUGHT_AND_BOWLED" && ` by ${fielder}`}
                          </span>
                        )}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="flex flex-wrap items-center gap-1.5 px-3 pt-2">
                  {summary.balls.map(({ ball }, i) => (
                    <BallSummary key={i} ball={ball} size="sm" />
                  ))}
                </ul>
              )}

              <div
                className={cn(
                  "mt-3 flex items-start justify-between gap-3 bg-muted/50 px-3 py-2 text-xs tabular-nums",
                  showDetails && "mt-0 border-t",
                )}
              >
                <div className="space-y-0.5">
                  <p>
                    <span className="font-semibold">
                      {teamScore.runs}/{teamScore.wickets}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      · RR {runRate(teamScore.runs, teamScore.legalBalls).toFixed(2)}
                    </span>
                  </p>
                  {bowler && (
                    <p className="text-muted-foreground">
                      {bowler.name} {bowler.wickets}/{bowler.runs} ({oversStr(bowler.balls)})
                    </p>
                  )}
                </div>
                <ul className="min-w-0 space-y-0.5 text-right">
                  {summary.batsmen.map((b) => (
                    <li key={b.name} className="truncate">
                      {b.name} <span className="font-semibold">{b.runs}</span>
                      <span className="text-muted-foreground"> ({b.balls})</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
    </ul>
  );
}

export default FullOverSummary;
