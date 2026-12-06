import type { ReactNode } from "react";

import { isLegal, isTeamWicket, oversStr, teamRuns } from "@/lib/scoring";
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
  /** Rendered under the score, e.g. the current over. */
  children?: ReactNode;
  className?: string;
}

function ChaseLine({ target, runsNeeded, ballsRemaining }: ChaseInfo) {
  const done = runsNeeded <= 0 || ballsRemaining <= 0;
  const rrr = ballsRemaining > 0 ? ((Math.max(runsNeeded, 0) / ballsRemaining) * 6).toFixed(2) : "-";
  return (
    <div className="mt-3 flex items-center justify-between gap-2 rounded-lg bg-primary/10 px-3 py-1.5 text-sm">
      <span className="font-semibold text-primary">
        {runsNeeded <= 0
          ? "Target reached"
          : ballsRemaining <= 0
            ? `Fell short by ${runsNeeded}`
            : `Need ${runsNeeded} off ${ballsRemaining} ball${ballsRemaining === 1 ? "" : "s"}`}
      </span>
      <span className="shrink-0 tabular-nums text-muted-foreground">
        Target {target}
        {!done && ` · RRR ${rrr}`}
      </span>
    </div>
  );
}

/** Shared with the skeleton so the loading state always matches the real block. */
export const SCORE_BLOCK = "rounded-2xl border bg-card p-3";
export const TEAM_ROW = "mb-2 flex items-center justify-between gap-2";
export const INNINGS_PILL =
  "shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground";
export const SCORE_ROW = "flex items-end justify-between gap-4";
export const OVER_ROW = "mt-5 border-t pt-3";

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
          <Stat label="CRR">{runRate.toFixed(2)}</Stat>
        </dl>
      </div>
      {chase && <ChaseLine {...chase} />}
      {children && <div className={OVER_ROW}>{children}</div>}
    </section>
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

export default ScoreDisplay;
