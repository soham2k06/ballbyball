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
  /** After the team name, e.g. "1st innings". */
  label?: string;
  /** Beside the team name, e.g. whether everything is saved. */
  status?: ReactNode;
  /** Innings length in balls, shown as "1.5/5". */
  maxBalls?: number;
  chase?: ChaseInfo | null;
  /** Each side's odds, under what's needed. */
  winBar?: ReactNode;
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
    detail: `Target ${target}${done ? "" : ` · ${rrr} an over`}`,
  };
}

function ChaseLine(chase: ChaseInfo) {
  const { status, detail } = chaseText(chase);
  return (
    <p className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span className="text-lg font-bold">{status}</span>
      <span className="text-xs text-board-muted">{detail}</span>
    </p>
  );
}

/** Shared with the skeleton so the loading state always matches the real block. */
const SCORE_BLOCK = "bleed board space-y-3 px-4 py-4 tabular-nums";
const SCORE_ROW = "flex items-start justify-between gap-4";
const BIG_SCORE = "text-[54px] font-black leading-[1.1] tracking-tight";
const OVER_ROW = "border-t border-white/10 pt-3";

/** The board: whose innings, the big score, overs, run rate and (optionally) the chase. */
function ScoreDisplay({
  runs,
  wickets,
  totalBalls,
  runRate,
  teamName,
  label,
  status,
  maxBalls,
  chase,
  winBar,
  note,
  children,
  className,
}: ScoreDisplayProps) {
  return (
    <section aria-label="Score" className={cn(SCORE_BLOCK, className)}>
      <div className={SCORE_ROW}>
        <div className="min-w-0">
          {(teamName || label || status) && (
            <p className="flex items-center gap-1.5 text-sm font-medium text-board-muted">
              <span className="truncate">{[teamName, label].filter(Boolean).join(" · ")}</span>
              {status}
            </p>
          )}
          <p className={BIG_SCORE}>
            {runs}
            <span className="text-board-muted">/{wickets}</span>
          </p>
        </div>
        <dl className="flex shrink-0 flex-col gap-1.5 text-right">
          <Stat label="Overs">
            {oversStr(totalBalls)}
            {maxBalls ? `/${oversStr(maxBalls)}` : null}
          </Stat>
          <Stat label="Run rate">{round(runRate)}</Stat>
        </dl>
      </div>
      {chase && (
        <div className="space-y-1.5">
          <ChaseLine {...chase} />
          {winBar}
        </div>
      )}
      {note && <div className="text-xs text-board-muted">{note}</div>}
      {children && <div className={OVER_ROW}>{children}</div>}
    </section>
  );
}

/** Projected totals for the first innings: at the current rate, and at two better ones. */
export function ProjectionNote({ projections }: { projections: Projection[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      Projected
      <ul className="flex gap-1.5">
        {projections.map((p) => (
          <li
            key={p.rate}
            className={cn("whitespace-nowrap rounded-full px-2 py-1", p.current ? "bg-white/20" : "bg-white/10")}
          >
            <span className="font-bold text-white">{p.runs}</span> {p.current ? "now" : `at ${p.rate}`}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Alpha were 42/3 at this stage · 4 runs ahead" during the chase. */
export function StageNote({ team, runs, wickets, current }: { team: string; runs: number; wickets: number; current: number }) {
  const diff = current - runs;
  const text = (n: number) => `${n} run${n === 1 ? "" : "s"}`;
  return (
    <>
      {team} were {runs}/{wickets} at this stage
      {" · "}
      <span className={cn("font-bold", diff > 0 ? "text-emerald-300" : diff < 0 ? "text-red-300" : "text-white")}>
        {diff > 0 ? `${text(diff)} ahead` : diff < 0 ? `${text(-diff)} behind` : "same score"}
      </span>
    </>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[11px] text-board-muted">{label}</dt>
      <dd className="text-lg font-bold leading-tight">{children}</dd>
    </div>
  );
}

/** Balls of the over in progress, with empty slots for the ones still to come. */
export function ThisOver({ balls, over }: { balls: BallView[]; over: number }) {
  const slots = balls.length + Math.max(0, 6 - balls.filter(isLegal).length);
  const runs = balls.reduce((a, b) => a + teamRuns(b), 0);
  const wickets = balls.filter(isTeamWicket).length;
  return (
    <div className="flex items-start justify-between gap-3" aria-label="This over">
      <ul className="flex min-w-0 flex-wrap gap-1.5">
        {Array.from({ length: slots }, (_, i) => (
          <BallSummary key={i} ball={balls[i]} size="sm" onBoard />
        ))}
      </ul>
      <p className="shrink-0 text-right text-xs leading-tight text-board-muted">
        Over {over}
        <span className="block text-base font-bold leading-tight text-white">
          {runs}
          {wickets > 0 && `/${wickets}`}
        </span>
      </p>
    </div>
  );
}

export default ScoreDisplay;
