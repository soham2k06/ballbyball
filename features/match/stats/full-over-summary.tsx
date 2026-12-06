import { runRate, WICKET_META, oversStr, type Ball } from "@/lib/scoring";

import BallSummary from "../scorer/ball-summary";

import { overSummaries } from "./utils";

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
  if (!balls.length)
    return (
      <div className="flex h-full min-h-96 flex-col items-center justify-center space-y-2 text-center">
        <h2 className="text-2xl font-bold">There is no data to show!</h2>
        <p>Start adding runs to see data</p>
      </div>
    );

  return (
    <ul className="h-[calc(100dvh-160px)] divide-y overflow-y-auto p-2">
      {overSummaries(balls, nameOf).map((summary) => (
        <div
          key={summary.number}
          className={`mx-auto flex max-w-7xl flex-col py-4 first:pt-0 ${showDetails ? "gap-4" : "gap-2"}`}
        >
          <div className="space-y-2 rounded-md bg-muted p-2">
            <div className="flex justify-between">
              <div className="flex flex-col gap-0.5 text-sm font-semibold">
                <h3>End of over {summary.number}</h3>
                <p className="text-xs">
                  {summary.overScore.runs}/{summary.overScore.wickets}
                </p>
              </div>
              <div className="flex flex-col items-end gap-0.5 text-sm font-semibold">
                <p>
                  {summary.teamScore.runs}/{summary.teamScore.wickets}
                </p>
                <p className="text-xs">RR: {runRate(summary.teamScore.runs, summary.teamScore.legalBalls)}</p>
              </div>
            </div>
            <div className="flex justify-between">
              <ul className="flex flex-col gap-1 text-xs leading-none">
                {summary.batsmen.map((b, i) => (
                  <li key={i} className="flex gap-2">
                    <p>{b.name}</p>
                    <p>
                      {b.runs} ({b.balls})
                    </p>
                  </li>
                ))}
              </ul>
              <ul className="flex flex-col gap-1 text-xs leading-none">
                {summary.bowler.map((b, i) => (
                  <li key={i} className="flex gap-2">
                    <p>{b.name}</p>
                    <p>
                      {b.runs}/{b.wickets} ({oversStr(b.balls)})
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {showDetails ? (
            <ul className="flex flex-col gap-4">
              {summary.balls.map(({ ball, overStr, batsman, bowler, fielder }, i) => (
                <li className="flex items-center gap-4 sm:gap-8" key={i}>
                  <BallSummary ball={ball} radius="sm" />
                  <p className="max-sm:text-sm">
                    {overStr}: {bowler} to {batsman}
                    {ball.wicket &&
                      ` - ${WICKET_META[ball.wicket.kind].label}${
                        ball.wicket.playerOutId !== ball.batsmanId ? ` (${ball.wicket.playerOutId === ball.nonStrikerId ? "non-striker" : "other"})` : ""
                      }${fielder && ball.wicket.kind !== "CAUGHT_AND_BOWLED" ? ` by ${fielder}` : ""}`}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="flex items-center gap-2 overflow-x-auto">
              {summary.balls.map(({ ball }, i) => (
                <BallSummary key={i} ball={ball} size="sm" />
              ))}
            </ul>
          )}
        </div>
      ))}
    </ul>
  );
}

export default FullOverSummary;
