import { ArrowDownRight, ArrowUpRight } from "lucide-react";

import {
  abbreviateEntity,
  chaseWinProbability,
  isLegal,
  oversStr,
  runRate,
  winPercent,
  WICKET_META,
  type Ball,
  round,
} from "@/lib/scoring";
import { cn } from "@/lib/utils";

import BallSummary from "../scorer/ball-summary";

import { overSummaries, scoreAtLegalBall, type OverSummary } from "./utils";
import CapBadge from "@/components/cap-badge";

export function NoBallsYet() {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-1 p-6 text-center">
      <p className="font-semibold">No balls bowled yet</p>
      <p className="text-sm text-muted-foreground">
        Overs will show up here as you score.
      </p>
    </div>
  );
}

export interface ChaseContext {
  target: number;
  maxBalls: number;
  maxWickets: number;
  chasingTeamName: string;
  /** The 1st innings, to compare the chase against at the same stage. */
  firstInnings: { teamName: string; balls: Ball[] };
}

type Badge = { label: string; tone: "good" | "bad" | "neutral" };

const BADGE_TONE: Record<Badge["tone"], string> = {
  good: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  bad: "bg-destructive/15 text-destructive",
  neutral: "bg-primary/10 text-primary",
};

function Pill({ badge }: { badge: Badge }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px] font-medium",
        BADGE_TONE[badge.tone],
      )}
    >
      {badge.label}
    </span>
  );
}

const rrr = (runsNeeded: number, ballsLeft: number) =>
  (runsNeeded / ballsLeft) * 6;

/** Maiden / best / most expensive tags. Best and worst only go to a single standout among complete overs. */
function overBadges(summaries: OverSummary[], complete: boolean[], inningsOver: boolean): Badge[][] {
  const runs = summaries.map((s) => s.overScore.runs);
  const done = runs.filter((_, i) => complete[i]);
  const max = Math.max(...done);
  const min = Math.min(...done);
  const unique = (v: number) => done.filter((r) => r === v).length === 1;

  return summaries.map((s, i) => {
    const badges: Badge[] = [];
    if (!complete[i]) {
      if (!inningsOver) badges.push({ label: "In progress", tone: "neutral" });
      return badges;
    }
    if (s.wicketMaiden) badges.push({ label: "Wicket maiden", tone: "good" });
    else if (s.maiden) badges.push({ label: "Maiden", tone: "good" });
    if (done.length >= 3 && max > min) {
      if (runs[i] === max && unique(max))
        badges.push({ label: "Most expensive", tone: "bad" });
      if (runs[i] === min && unique(min) && !s.maiden)
        badges.push({ label: "Best over", tone: "good" });
    }
    return badges;
  });
}

/** One-line win probability bar: chasing side on the left, defending side on the right. */
export function WinBar({
  score,
  prev,
  chase,
  onBoard,
}: {
  /** On the dark score board, which looks the same in both themes. */
  onBoard?: boolean;
  score: Pick<OverSummary["teamScore"], "runs" | "wickets" | "legalBalls">;
  /** Score a over earlier, for the change arrow. */
  prev?: OverSummary["teamScore"];
  chase: ChaseContext;
}) {
  const at = (score: Pick<OverSummary["teamScore"], "runs" | "wickets" | "legalBalls">) =>
    winPercent(
      chaseWinProbability({
        target: chase.target,
        runs: score.runs,
        wickets: score.wickets,
        legalBalls: score.legalBalls,
        maxBalls: chase.maxBalls,
        maxWickets: chase.maxWickets,
      }),
    );
  const now = at(score);
  const delta = prev ? now - at(prev) : 0;
  const chasing = abbreviateEntity(chase.chasingTeamName);
  const defending = abbreviateEntity(chase.firstInnings.teamName);

  return (
    <div
      className="flex items-center gap-2 text-[11px] font-medium tabular-nums"
      aria-label={`Win probability: ${chase.chasingTeamName} ${now}%, ${chase.firstInnings.teamName} ${100 - now}%`}
    >
      <span className={cn("shrink-0 font-semibold text-primary", onBoard && "text-amber-400")}>
        {chasing} {now}%
      </span>
      {delta !== 0 && (
        <span
          className={cn(
            "-ml-1 flex shrink-0 items-center",
            delta > 0
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-destructive",
          )}
          title="Change in the chasing side's win probability this over"
        >
          {delta > 0 ? (
            <ArrowUpRight className="size-3" />
          ) : (
            <ArrowDownRight className="size-3" />
          )}
          {Math.abs(delta)}
        </span>
      )}
      <div className={cn("flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted-foreground/25", onBoard && "bg-blue-400")}>
        <div
          className={cn("h-full bg-primary transition-[width]", onBoard ? "bg-amber-400" : "rounded-full")}
          style={{ width: `${now}%` }}
        />
      </div>
      <span className={cn("shrink-0 text-muted-foreground", onBoard && "font-semibold text-blue-300")}>
        {100 - now}% {defending}
      </span>
    </div>
  );
}

function ChaseStrip({
  summary,
  prev,
  chase,
}: {
  summary: OverSummary;
  /** Score at the end of the previous over (zero for the first). */
  prev: OverSummary["teamScore"];
  chase: ChaseContext;
}) {
  const { teamScore } = summary;
  const runsNeeded = chase.target - teamScore.runs;
  const ballsLeft = chase.maxBalls - teamScore.legalBalls;
  const live = runsNeeded > 0 && ballsLeft > 0;

  const now = live ? rrr(runsNeeded, ballsLeft) : 0;
  const prevBallsLeft = chase.maxBalls - prev.legalBalls;
  const before =
    prevBallsLeft > 0 ? rrr(chase.target - prev.runs, prevBallsLeft) : null;
  const delta = before === null ? 0 : now - before;

  const then = scoreAtLegalBall(chase.firstInnings.balls, teamScore.legalBalls);
  const diff = then ? teamScore.runs - then.runs : 0;

  return (
    <div className="mx-3 mt-3 space-y-1.5 rounded-xl bg-primary/5 px-4 py-2.5 tabular-nums">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-primary">
          {runsNeeded <= 0
            ? "Target reached"
            : runsNeeded === 1 &&
                (ballsLeft <= 0 || teamScore.wickets >= chase.maxWickets)
              ? "Scores level"
              : ballsLeft <= 0
                ? `Fell short by ${runsNeeded}`
                : `Need ${runsNeeded} off ${ballsLeft} ball${ballsLeft === 1 ? "" : "s"}`}
        </span>
        {live && (
          <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
            RRR{" "}
            <span className="font-semibold text-foreground">
              {round(now)}
            </span>
            {Math.abs(delta) >= 0.01 && (
              <span
                className={cn(
                  "flex items-center text-xs font-medium",
                  delta < 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-destructive",
                )}
                title={`Was ${before!.toFixed(2)} before this over`}
              >
                {delta < 0 ? (
                  <ArrowDownRight className="size-3.5" />
                ) : (
                  <ArrowUpRight className="size-3.5" />
                )}
                {Math.abs(delta).toFixed(2)}
              </span>
            )}
          </span>
        )}
      </div>
      <WinBar score={summary.teamScore} prev={prev} chase={chase} />
      {then && (
        <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="min-w-0 truncate">
            {chase.firstInnings.teamName} at {oversStr(teamScore.legalBalls)} ov
          </span>
          <span className="shrink-0">
            <span className="font-medium text-foreground">
              {then.runs}/{then.wickets}
            </span>
            <span
              className={cn(
                "ml-1.5 font-medium",
                diff > 0 && "text-emerald-600 dark:text-emerald-400",
                diff < 0 && "text-destructive",
              )}
            >
              {diff === 0
                ? "level"
                : `${Math.abs(diff)} ${diff > 0 ? "ahead" : "behind"}`}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}

const START = { runs: 0, wickets: 0, legalBalls: 0 };

/** Before the first ball of the chase: the target and the opening odds. */
function ChaseStart({ chase }: { chase: ChaseContext }) {
  return (
    <li className="bleed surface space-y-2 px-4 py-3 tabular-nums">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">Start of chase</span>
        <span className="text-muted-foreground">
          Target{" "}
          <span className="font-semibold text-foreground">{chase.target}</span>{" "}
          · RRR {round(rrr(chase.target, chase.maxBalls))}
        </span>
      </div>
      <WinBar score={START} chase={chase} />
    </li>
  );
}

function FullOverSummary({
  balls,
  showDetails,
  nameOf,
  chase,
  inningsOver = false,
}: {
  /** Balls of one innings. */
  balls: Ball[];
  showDetails: boolean;
  nameOf: (id: string) => string;
  /** Set for a chasing innings: adds runs needed, RRR trend and a 1st-innings comparison per over. */
  chase?: ChaseContext | null;
  /** The innings has finished, so a short last over isn't still in progress. */
  inningsOver?: boolean;
}) {
  if (!balls.length)
    return chase ? (
      <ul>
        <ChaseStart chase={chase} />
      </ul>
    ) : (
      <NoBallsYet />
    );

  const summaries = overSummaries(balls, nameOf);
  const last = summaries.length - 1;
  const complete = summaries.map(
    (s, i) => i < last || s.balls.filter((b) => isLegal(b.ball)).length >= 6,
  );
  const badges = overBadges(summaries, complete, inningsOver);

  return (
    // Latest over first: that's the one a scorer usually wants to check.
    <ul className="space-y-3">
      {summaries
        .map((summary, i) => ({ summary, i }))
        .reverse()
        .map(({ summary, i }) => {
          const { overScore, teamScore, partnership } = summary;
          const bowler = summary.bowler[0];
          const prev =
            i > 0
              ? summaries[i - 1].teamScore
              : { runs: 0, wickets: 0, legalBalls: 0 };
          return (
            <li
              key={summary.number}
              className="bleed surface overflow-hidden"
            >
              <div className="flex items-start justify-between gap-3 px-4 pt-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold">
                    Over {summary.number}
                    {badges[i].map((b) => (
                      <Pill key={b.label} badge={b} />
                    ))}
                  </p>
                  {bowler && (
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {bowler.name}
                      <CapBadge playerId={bowler.id} className="ml-1" />
                    </p>
                  )}
                </div>
                <p className="shrink-0 text-right tabular-nums">
                  <span className="text-lg font-bold">{overScore.runs}</span>
                  <span className="text-xs text-muted-foreground">
                    {" "}
                    run{overScore.runs === 1 ? "" : "s"}
                  </span>
                  {overScore.wickets > 0 && (
                    <span className="ml-1.5 rounded-full bg-destructive/15 px-1.5 py-0.5 text-[11px] font-semibold text-destructive">
                      {overScore.wickets}W
                    </span>
                  )}
                </p>
              </div>

              {showDetails ? (
                <ul className="mt-2 divide-y border-t">
                  {summary.balls.map(
                    ({ ball, overStr, batsman, bowler: by, fielder }, j) => (
                      <li key={j} className="flex items-center gap-3 px-4 py-2">
                        <span className="w-7 shrink-0 text-xs tabular-nums text-muted-foreground">
                          {overStr}
                        </span>
                        <BallSummary ball={ball} size="sm" radius="sm" />
                        <p className="min-w-0 text-sm">
                          <span className="text-muted-foreground">
                            {by} to{" "}
                          </span>
                          {batsman}
                          {ball.wicket && (
                            <span className="block text-xs font-medium text-destructive">
                              {WICKET_META[ball.wicket.kind].label}
                              {ball.wicket.playerOutId !== ball.batsmanId &&
                                ` (${ball.wicket.playerOutId === ball.nonStrikerId ? "non-striker" : "other"})`}
                              {fielder &&
                                ball.wicket.kind !== "CAUGHT_AND_BOWLED" &&
                                ` by ${fielder}`}
                            </span>
                          )}
                        </p>
                      </li>
                    ),
                  )}
                </ul>
              ) : (
                <ul className="flex flex-wrap items-center gap-1.5 px-4 pt-2">
                  {summary.balls.map(({ ball }, j) => (
                    <BallSummary key={j} ball={ball} size="sm" />
                  ))}
                </ul>
              )}

              {chase && (
                <ChaseStrip summary={summary} prev={prev} chase={chase} />
              )}

              <div className="mt-3 flex items-start justify-between gap-3 border-t bg-muted/50 px-4 py-2.5 text-xs tabular-nums">
                <div className="space-y-1">
                  <p>
                    <span className="font-semibold">
                      {teamScore.runs}/{teamScore.wickets}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      · RR{" "}
                      {runRate(teamScore.runs, teamScore.legalBalls).toFixed(2)}
                    </span>
                  </p>
                  {bowler && (
                    <p className="text-muted-foreground">
                      {bowler.name}
                      <CapBadge playerId={bowler.id} className="mx-1" /> {bowler.runs}/{bowler.wickets} (
                      {oversStr(bowler.balls)})
                    </p>
                  )}
                </div>
                <div className="min-w-0 space-y-1 text-right">
                  <ul className="space-y-1">
                    {summary.batsmen.map((b) => (
                      <li key={b.id} className="truncate">
                        <CapBadge playerId={b.id} className="mr-1" />
                        {b.name} <span className="font-semibold">{b.runs}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          ({b.balls})
                        </span>
                      </li>
                    ))}
                  </ul>
                  {summary.batsmen.length === 2 &&
                    (partnership.runs > 0 || partnership.balls > 0) && (
                      <p className="text-muted-foreground">
                        Partnership{" "}
                        <span className="font-semibold text-foreground">
                          {partnership.runs}
                        </span>{" "}
                        ({partnership.balls})
                      </p>
                    )}
                </div>
              </div>
            </li>
          );
        })}
      {chase && <ChaseStart chase={chase} />}
    </ul>
  );
}

export default FullOverSummary;
