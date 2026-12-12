import type { ReactNode } from "react";

import { isLegal, isTeamWicket, oversStr, round, teamRuns, type Projection } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import BallSummary, { type BallView } from "./ball-summary";

export interface ChaseInfo {
  target: number;
  runsNeeded: number;
  ballsRemaining: number;
}

interface ScoreDisplayProps {
  runs: number;
  wickets: number;
  totalBalls: number;
  runRate: number;
  /** Batting side. */
  teamName?: string;
  /** Small label on the right of the team name, e.g. "1st innings". */
  label?: string;
  /** Innings length in balls, shown as "1.5 / 5 ov". */
  maxBalls?: number;
  chase?: ChaseInfo | null;
  /** A line of context under the score, e.g. the projected total. */
  note?: ReactNode;
  /** Rendered under the score, e.g. the current over. */
  children?: ReactNode;
  className?: string;
}

function chaseText({ target, runsNeeded, ballsRemaining }: ChaseInfo) {
  const done = runsNeeded <= 0 || ballsRemaining <= 0;
  const rrr = ballsRemaining > 0 ? ((Math.max(runsNeeded, 0) / ballsRemaining) * 6).toFixed(2) : "-";
  return {
    status:
      runsNeeded <= 0
        ? "Target reached"
        : ballsRemaining <= 0
          ? `Fell short by ${runsNeeded}`
          : `Need ${runsNeeded} off ${ballsRemaining} ball${ballsRemaining === 1 ? "" : "s"}`,
    detail: `Target ${target}${done ? "" : ` · RRR ${rrr}`}`,
  };
}

function ChaseLine({ className, ...chase }: ChaseInfo & { className?: string }) {
  const { status, detail } = chaseText(chase);
  return (
    <div
      className={cn(
        "mt-3 flex items-center justify-between gap-2 rounded-lg bg-primary/10 px-3 py-1.5 text-sm",
        className,
      )}
    >
      <span className="font-semibold text-primary">{status}</span>
      <span className="shrink-0 tabular-nums text-muted-foreground">{detail}</span>
    </div>
  );
}

/** Shared with the skeleton so the loading state always matches the real block. */
export const SCORE_BLOCK = "rounded-2xl border bg-card p-3";
export const TEAM_ROW = "mb-2 flex items-center justify-between gap-2";
export const INNINGS_PILL =
  "shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground";
export const SCORE_ROW = "flex items-end justify-between gap-4";
export const OVER_ROW = "mt-3 border-t pt-3";

/** The main score block: team, big score, overs, run rate and (optionally) the chase. */
function ScoreDisplay({
  runs,
  wickets,
  totalBalls,
  runRate,
  teamName,
  label,
  maxBalls,
  chase,
  note,
  children,
  className,
}: ScoreDisplayProps) {
  return (
    <section className={cn(SCORE_BLOCK, className)}>
      {(teamName || label) && (
        <div className={TEAM_ROW}>
          <p className="truncate text-sm font-semibold">{teamName}</p>
          {label && (
            <span className={INNINGS_PILL}>{label}</span>
          )}
        </div>
      )}
      <div className={SCORE_ROW}>
        <p className="text-5xl font-bold leading-none tracking-tight tabular-nums">
          {runs}
          <span className="text-muted-foreground">/{wickets}</span>
        </p>
        <dl className="flex shrink-0 gap-5 text-right tabular-nums">
          <Stat label="Overs">
            {oversStr(totalBalls)}
            {maxBalls ? <span className="text-sm font-normal text-muted-foreground">/{oversStr(maxBalls)}</span> : null}
          </Stat>
          <Stat label="CRR">{round(runRate)}</Stat>
        </dl>
      </div>
      {chase && <ChaseLine {...chase} />}
      {note && <div className="mt-2 truncate text-xs tabular-nums text-muted-foreground">{note}</div>}
      {children && <div className={OVER_ROW}>{children}</div>}
    </section>
  );
}

/**
 * Projected totals for the first innings, as a row of columns (total over rate)
 * so the current-rate figure and the "what if" rates read at a glance.
 */
export function ProjectionNote({ projections }: { projections: Projection[] }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-muted/60 px-3 py-1.5">
      <span className="text-[11px] font-bold uppercase tracking-wide">Projected</span>
      <ul className="flex gap-5 text-right">
        {projections.map((p) => (
          <li key={p.rate} className="leading-tight">
            <span
              className={cn("block text-sm font-semibold", p.current ? "text-foreground" : "text-foreground/60")}
            >
              {p.runs}
            </span>
            <span className="text-[11px]">at {p.current ? round(p.rate) : p.rate}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Alpha were 42/3 at this stage · 4 runs ahead" during the chase. */
export function StageNote({ team, runs, wickets, current }: { team: string; runs: number; wickets: number; current: number }) {
  const diff = current - runs;
  return (
    <>
      {team} were <span className="font-semibold text-foreground">{runs}/{wickets}</span> at this stage
      {" · "}
      <span
        className={cn(
          "font-semibold",
          diff > 0 ? "text-emerald-600 dark:text-emerald-400" : diff < 0 ? "text-rose-600 dark:text-rose-400" : "",
        )}
      >
        {diff > 0 ? `${diff} runs ahead` : diff < 0 ? `${-diff} runs behind` : "same score"}
      </span>
    </>
  );
}

export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold leading-none">{children}</dd>
    </div>
  );
}

/** Balls of the over in progress, with empty slots for the ones still to come. */
export function ThisOver({ balls }: { balls: BallView[] }) {
  const slots = balls.length + Math.max(0, 6 - balls.filter(isLegal).length);
  const runs = balls.reduce((a, b) => a + teamRuns(b), 0);
  const wickets = balls.filter(isTeamWicket).length;
  return (
    <div className="flex items-center gap-2" aria-label="This over">
      <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {Array.from({ length: slots }, (_, i) => (
          <BallSummary key={i} ball={balls[i]} size="sm" />
        ))}
      </ul>
      <span className="shrink-0 text-right text-xs leading-tight tabular-nums text-muted-foreground">
        <span className="block font-semibold text-foreground">
          {runs}
          {wickets > 0 && `/${wickets}`}
        </span>
        this over
      </span>
    </div>
  );
}

/** Compact score for dialogs that cover the main score (e.g. the batter/bowler pickers). */
export function ScoreStrip({
  runs,
  wickets,
  totalBalls,
  maxBalls,
  runRate,
  chase,
  lastOver,
}: Pick<ScoreDisplayProps, "runs" | "wickets" | "totalBalls" | "maxBalls" | "runRate" | "chase"> & {
  /** Balls of the latest over, finished or in progress. */
  lastOver: BallView[];
}) {
  const complete = lastOver.filter(isLegal).length === 6;
  const overRuns = lastOver.reduce((a, b) => a + teamRuns(b), 0);
  const overWickets = lastOver.filter(isTeamWicket).length;
  return (
    <section className="space-y-2 border-b bg-muted/40 px-4 py-2.5" aria-label="Score">
      <div className="flex items-baseline justify-between gap-3 tabular-nums">
        <p className="text-2xl font-bold leading-none tracking-tight">
          {runs}
          <span className="text-muted-foreground">/{wickets}</span>
          <span className="ml-2 text-sm font-medium text-muted-foreground">
            {oversStr(totalBalls)}
            {maxBalls ? `/${oversStr(maxBalls)}` : ""} ov
          </span>
        </p>
        <span className="shrink-0 text-xs font-medium text-muted-foreground">CRR {round(runRate)}</span>
      </div>
      {chase && <ChaseLine {...chase} className="mt-0 px-2.5 py-1 text-xs" />}
      {lastOver.length > 0 && (
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            {complete ? "Last over" : "This over"}
          </span>
          <ul className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {lastOver.map((b, i) => (
              <BallSummary key={i} ball={b} size="xs" />
            ))}
          </ul>
          <span className="shrink-0 text-xs font-semibold tabular-nums">
            {overRuns}
            {overWickets > 0 && `/${overWickets}`}
          </span>
        </div>
      )}
    </section>
  );
}

export default ScoreDisplay;
