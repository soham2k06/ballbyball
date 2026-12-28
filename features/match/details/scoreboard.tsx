import type { ReactNode } from "react";

import { Trophy, Zap } from "lucide-react";

import {
  currentInnings,
  inningsLabel,
  isChasing,
  oversStr,
  round,
  type InningsState,
  type MatchResult,
  type MatchState,
} from "@/lib/scoring";
import { abbreviateEntity, cn } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import { Button } from "@/components/ui/button";

import { WinBar } from "@/features/match/stats/full-over-summary";

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** Results use short team names, which can be the same for both sides; there's room for the full one here. */
function resultText(result: MatchResult, state: MatchState) {
  if (result.winner === -1) return result.text;
  const { name } = state.setup.teams[result.winner];
  return result.text.replace(
    `${abbreviateEntity(name)} won`,
    () => `${name} won`,
  );
}

function TeamScore({
  innings: inn,
  tone,
  won,
  batting,
  alignEnd,
}: {
  innings: InningsState;
  /** Matches the team's line in the worm chart. */
  tone: string;
  won: boolean;
  batting: boolean;
  alignEnd?: boolean;
}) {
  const strong = won || batting;
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4",
        alignEnd && "items-end text-right sm:flex-row-reverse",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-bold uppercase sm:size-14 sm:text-base",
          tone,
        )}
      >
        {abbreviateEntity(inn.battingTeam.name).slice(0, 3)}
      </span>
      <div className="min-w-0 max-w-full">
        <p
          className={cn(
            "flex items-center gap-1.5 text-sm sm:text-base",
            strong ? "font-semibold" : "text-muted-foreground",
            alignEnd && "justify-end",
          )}
        >
          <span className="line-clamp-2 break-words">
            {inn.battingTeam.name}
          </span>
          {won && (
            <Trophy
              aria-label="Winner"
              className="size-4 shrink-0 text-amber-500"
            />
          )}
          {batting && (
            <span
              role="img"
              aria-label="Batting"
              className="size-2 shrink-0 rounded-full bg-primary"
            />
          )}
        </p>
        {inn.balls.length ? (
          <p className="mt-0.5 tabular-nums">
            <span
              className={cn(
                "text-3xl font-bold leading-tight tracking-tight sm:text-4xl",
                !strong && "text-muted-foreground",
              )}
            >
              {inn.runs}/{inn.wickets}
            </span>
            <span className="block text-xs text-muted-foreground sm:text-sm">
              {oversStr(inn.legalBalls)} ov · RR {round(inn.runRate)}
            </span>
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Yet to bat</p>
        )}
      </div>
    </div>
  );
}

/** Top of the match page: who's playing, the scores, and where the match stands. */
function Scoreboard({
  match,
  state,
  result,
  onSuperOver,
}: {
  match: MatchExtended;
  state: MatchState;
  /** Set once the match has ended. */
  result: MatchResult | null;
  onSuperOver?: () => void;
}) {
  const [first, second] = state.innings;
  const live = currentInnings(state);
  const started = first.balls.length > 0;
  const winnerId =
    result && result.winner !== -1 ? state.setup.teams[result.winner].id : null;

  const need =
    isChasing(state) && state.target !== null ? state.target - live.runs : null;
  const ballsLeft = live.maxBalls - live.legalBalls;
  const superOver = state.current >= 2;

  let headline: ReactNode;
  let detail: string | null = null;
  if (result) headline = resultText(result, state);
  else if (need !== null) {
    headline = `${live.battingTeam.name} need ${need} run${need === 1 ? "" : "s"} off ${ballsLeft} ball${ballsLeft === 1 ? "" : "s"}`;
    detail = `Target ${state.target}${ballsLeft > 0 ? ` · Required rate ${round((need / ballsLeft) * 6)}` : ""}`;
  } else if (superOver)
    headline = `Match tied · ${inningsLabel(live)} in progress`;
  else
    headline = started
      ? `${first.battingTeam.name} batting first`
      : "Waiting for the first ball";

  // Odds are only meaningful in the match's own chase, not a super over.
  const chase =
    !result && need !== null && !superOver
      ? {
          target: state.target!,
          maxBalls: second.maxBalls,
          maxWickets: second.maxWickets,
          chasingTeamName: second.battingTeam.name,
          firstInnings: {
            teamName: first.battingTeam.name,
            balls: first.balls,
          },
        }
      : null;

  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex items-start justify-between gap-3 border-b px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h1 className="break-words font-semibold leading-tight">
            {match.name}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {dateFmt.format(new Date(match.createdAt))} · {match.overs} over
            {match.overs === 1 ? "" : "s"} a side
          </p>
        </div>
        {result || !started ? (
          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            {result ? "Finished" : "Not started"}
          </span>
        ) : (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-destructive/15 px-2.5 py-1 text-xs font-semibold text-red-600 dark:text-red-400">
            <span className="size-2 animate-pulse rounded-full bg-current" />
            Live
          </span>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-5 sm:gap-6 sm:px-6 sm:py-7">
        <TeamScore
          innings={first}
          tone="bg-blue-500/15 text-blue-700 dark:text-blue-300"
          won={winnerId === first.battingTeam.id}
          batting={
            !result && started && live.battingTeam.id === first.battingTeam.id
          }
        />
        <span className="text-xs font-semibold text-muted-foreground">vs</span>
        <TeamScore
          innings={second}
          tone="bg-amber-500/15 text-amber-700 dark:text-amber-300"
          won={winnerId === second.battingTeam.id}
          batting={!result && live.battingTeam.id === second.battingTeam.id}
          alignEnd
        />
      </div>

      {state.superOvers.map((pair) => (
        <div
          key={pair[0].index}
          className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 border-t px-4 py-2 text-sm tabular-nums sm:px-6"
        >
          {/* The side that batted second bats first here, so line scores up by team, not by order. */}
          {[first, second].map((inn, i) => {
            const so = pair.find(
              (s) => s.battingTeam.id === inn.battingTeam.id,
            )!;
            return (
              <span
                key={inn.index}
                className={cn(
                  "font-semibold",
                  i ? "order-3 text-right" : "order-1",
                )}
              >
                {so.balls.length ? `${so.runs}/${so.wickets}` : "–"}
              </span>
            );
          })}
          <span className="order-2 text-xs text-muted-foreground">
            {inningsLabel(pair[0])}
          </span>
        </div>
      ))}

      <div className="space-y-2 border-t bg-primary/5 px-4 py-3 text-center sm:px-6">
        <p className="font-semibold text-primary">{headline}</p>
        {detail && (
          <p className="text-xs tabular-nums text-muted-foreground">{detail}</p>
        )}
        {chase && (
          <div className="mx-auto max-w-xl pt-1">
            <WinBar score={second} chase={chase} />
          </div>
        )}
        {onSuperOver && (
          <div className="flex flex-col items-center gap-2 pt-1">
            <p className="text-sm text-muted-foreground">
              Play a super over to decide it: one over and two wickets each
              side.
            </p>
            <Button onClick={onSuperOver} className="h-10">
              <Zap className="mr-1.5 size-4" />
              Play {state.superOvers.length ? "another " : ""}super over
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

export default Scoreboard;
