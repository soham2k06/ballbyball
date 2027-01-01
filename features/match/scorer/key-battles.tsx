import { X } from "lucide-react";

import type { KeyBattle } from "@/lib/scoring";

import PlayerAvatar from "@/components/player-avatar";

/** Match-ups to watch, shown before the first ball of an innings. */
function KeyBattles({
  battles,
  battingTeam,
  bowlingTeam,
  period,
  onDismiss,
}: {
  battles: KeyBattle[];
  battingTeam: string;
  bowlingTeam: string;
  /** Which matches they're from: "this month". */
  period: string;
  onDismiss: () => void;
}) {
  return (
    <section className="bleed surface relative py-3">
      <header className="px-4 pr-12">
        <h3 className="text-sm font-semibold">Key battles</h3>
        <p className="truncate text-xs text-muted-foreground">
          {battingTeam} batters against {bowlingTeam} bowlers, {period}
        </p>
      </header>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Hide key battles"
        className="absolute right-1.5 top-1.5 flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="size-4" />
      </button>

      <ul className="mt-2.5 space-y-2.5 px-4">
        {battles.map((b) => (
          <li key={`${b.batsmanId}-${b.bowlerId}`} className="flex items-center gap-2.5">
            <PlayerAvatar name={b.batsman} className="size-8" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold leading-tight">
                {b.batsman} <span className="font-normal text-muted-foreground">v</span> {b.bowler}
              </p>
              <p className="mt-0.5 text-xs leading-tight text-muted-foreground">{b.headline}</p>
            </div>
            <p className="shrink-0 font-bold tabular-nums">
              {b.runs} <span className="text-xs font-normal text-muted-foreground">({b.balls})</span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default KeyBattles;
