import { Swords, X } from "lucide-react";

import type { KeyBattle } from "@/lib/scoring";

import ProgressSplit from "@/components/progress-split";

/** All-time match-ups to watch, shown before the first ball of an innings. */
function KeyBattles({
  battles,
  battingTeam,
  bowlingTeam,
  onDismiss,
}: {
  battles: KeyBattle[];
  battingTeam: string;
  bowlingTeam: string;
  onDismiss: () => void;
}) {
  return (
    <section className="rounded-2xl border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="flex items-center gap-1.5 font-semibold">
            <Swords className="size-4 text-primary" /> Key battles
          </h3>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {battingTeam} batters vs {bowlingTeam} bowlers · all-time
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Hide key battles"
          className="-m-1.5 shrink-0 rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>

      <ul className="mt-4 space-y-5">
        {battles.map((b) => (
          <li key={`${b.batsmanId}-${b.bowlerId}`} className="space-y-2.5">
            <div>
              <p className="truncate text-sm font-semibold">
                {b.batsman} <span className="font-normal text-muted-foreground">vs</span> {b.bowler}
              </p>
              <p className="mt-0.5 text-sm text-muted-foreground">{b.headline}</p>
            </div>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs tabular-nums text-muted-foreground">
              <span>
                <span className="font-semibold text-foreground">{b.runs}</span> runs off {b.balls}
              </span>
              <span>
                Strike rate <span className="font-semibold text-foreground">{Math.round(b.strikeRate)}</span>
              </span>
              <span>
                out <span className="font-semibold text-foreground">{b.wickets}</span> time{b.wickets === 1 ? "" : "s"}
              </span>
            </p>
            <ProgressSplit points={b.dominance} title="On top" labels={[b.batsman, b.bowler]} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default KeyBattles;
