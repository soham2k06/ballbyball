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

import StatusPill from "@/features/match/status-pill";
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

function TeamRow({
  innings: inn,
  superOvers,
  side,
  won,
  faded,
  batting,
}: {
  innings: InningsState;
  /** This side's super overs, in order. */
  superOvers: InningsState[];
  side: 0 | 1;
  won: boolean;
  /** Lost, so the winner stands out. */
  faded: boolean;
  batting: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden
        className={cn("h-7 w-1 shrink-0 rounded-full", side ? "bg-amber-400" : "bg-blue-400")}
      />
      <span className={cn("flex min-w-0 flex-1 items-center gap-1.5 text-lg font-semibold", faded && "opacity-70")}>
        <span className="line-clamp-2 min-w-0 break-words leading-tight">{inn.battingTeam.name}</span>
        {won && <Trophy aria-label="Winner" className="size-4 shrink-0 text-amber-400" />}
        {batting && <span role="img" aria-label="Batting" className="size-2 shrink-0 rounded-full bg-emerald-400" />}
      </span>
      {inn.balls.length ? (
        <span className="flex shrink-0 items-center gap-2">
          <span className="text-xs text-board-muted">({oversStr(inn.legalBalls)})</span>
          <span className={cn("text-[28px] font-bold leading-none tracking-tight", faded && "opacity-70")}>
            {inn.runs}/{inn.wickets}
          </span>
          {superOvers.map((so) => (
            <span
              key={so.index}
              title={inningsLabel(so)}
              className="rounded-full bg-white/15 px-1.5 py-0.5 text-[11px] font-bold"
            >
              SO {so.balls.length ? `${so.runs}/${so.wickets}` : "–"}
            </span>
          ))}
        </span>
      ) : (
        <span className="shrink-0 text-sm text-board-muted">Yet to bat</span>
      )}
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
    <section aria-label="Score" className="bleed board space-y-3 px-4 py-4 tabular-nums">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-board-muted">
          {match.overs} over{match.overs === 1 ? "" : "s"} a side · {dateFmt.format(new Date(match.createdAt))}
        </p>
        <StatusPill onBoard status={result ? "finished" : started ? "live" : "upcoming"} />
      </div>

      {state.innings.map((inn, i) => {
        const won = winnerId === inn.battingTeam.id;
        return (
          <TeamRow
            key={inn.index}
            side={i as 0 | 1}
            innings={inn}
            superOvers={state.superOvers.flatMap((pair) =>
              pair.filter((so) => so.battingTeam.id === inn.battingTeam.id),
            )}
            won={won}
            faded={!!winnerId && !won}
            batting={!result && started && live.battingTeam.id === inn.battingTeam.id}
          />
        );
      })}

      <div className="space-y-2 border-t border-white/10 pt-3">
        <div>
          <p className={cn("text-lg font-bold leading-tight", result && "text-amber-200")}>{headline}</p>
          {detail && <p className="mt-0.5 text-sm text-board-muted">{detail}</p>}
        </div>
        {chase && <WinBar score={second} chase={chase} onBoard />}
        {onSuperOver && (
          <div className="space-y-3 pt-1">
            <p className="text-sm text-board-muted">
              Play a super over to decide it: one over and two wickets each
              side.
            </p>
            <Button onClick={onSuperOver} className="w-full sm:w-auto">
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
