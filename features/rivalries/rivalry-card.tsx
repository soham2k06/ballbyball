import { cn, round } from "@/lib/utils";
import type { RivalriesResult } from "@/types";

import ProgressSplit from "@/components/progress-split";

import BallSummary from "../match/scorer/ball-summary";

function Figure({ label, value, accent }: { label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <div className="min-w-0 text-center">
      <p className={cn("text-lg font-bold tabular-nums leading-tight", accent && "text-destructive")}>
        {value}
      </p>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

function RivalryCard({
  rivalry,
  player,
  inMatch,
}: {
  rivalry: RivalriesResult;
  player: string | null;
  inMatch?: boolean;
}) {
  const dim = (id: string) => !!player && player !== id;
  const Root = inMatch ? "div" : "li";
  return (
    <Root className={cn(!inMatch && "rounded-xl border bg-card p-3 shadow-sm")}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">Batter</p>
          <p className={cn("truncate font-semibold", dim(rivalry.batsmanId) && "font-normal text-muted-foreground")}>
            {rivalry.batsman}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
          VS
        </span>
        <div className="min-w-0 flex-1 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            Bowler
          </p>
          <p className={cn("truncate font-semibold", dim(rivalry.bowlerId) && "font-normal text-muted-foreground")}>
            {rivalry.bowler}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-1 rounded-lg bg-muted/50 py-2">
        <Figure label="Runs" value={rivalry.runs} />
        <Figure label="Balls" value={rivalry.balls} />
        <Figure label="SR" value={round(rivalry.strikeRate, 0)} />
        <Figure label={rivalry.wickets === 1 ? "Out" : "Outs"} value={rivalry.wickets} accent={rivalry.wickets > 0} />
      </div>

      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>
          {rivalry.boundaries} boundar{rivalry.boundaries === 1 ? "y" : "ies"} · {rivalry.dots} dot
          {rivalry.dots === 1 ? "" : "s"}
        </span>
        {!inMatch && !!rivalry.matches && (
          <span>
            {rivalry.matches} match{rivalry.matches === 1 ? "" : "es"}
          </span>
        )}
      </div>

      <div className="mt-3">
        <ProgressSplit points={rivalry.dominance} title="On top" />
      </div>

      {!!rivalry.recentBalls.length && (
        <div className="mt-3">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {inMatch ? "Balls" : "Recent balls"}
          </p>
          <ul className="flex gap-1.5 overflow-x-auto pb-1">
            {rivalry.recentBalls.map((ball, i) => (
              <BallSummary key={i} ball={ball} size="xs" />
            ))}
          </ul>
        </div>
      )}
    </Root>
  );
}

export default RivalryCard;
