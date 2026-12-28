import { round, teamStats, type MatchState } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import SectionCard from "./section-card";

type Stats = ReturnType<typeof teamStats>;

const ROWS: {
  label: string;
  value: (s: Stats) => number;
  text?: (s: Stats) => string;
  /** Fewer is better. */
  low?: boolean;
}[] = [
  {
    label: "Run rate",
    value: (s) => s.runRate,
    text: (s) => String(round(s.runRate)),
  },
  { label: "Fours", value: (s) => s.fours },
  { label: "Sixes", value: (s) => s.sixes },
  {
    label: "Dot balls",
    value: (s) => s.dotPercent,
    text: (s) => `${s.dots} (${s.dotPercent}%)`,
    low: true,
  },
  { label: "Extras received", value: (s) => s.extras },
  { label: "Best partnership", value: (s) => s.bestPartnership },
  { label: "Best over", value: (s) => s.bestOver },
];

/** Both teams' batting side by side; the better number of each row is bold. */
function TeamComparison({ state }: { state: MatchState }) {
  const [a, b] = state.innings.map((inn) =>
    inn.balls.length ? teamStats(inn.balls) : null,
  );
  const [first, second] = state.innings;

  return (
    <SectionCard title="Team comparison">
      <div className="flex justify-between gap-4 px-3 pt-3 text-sm font-semibold">
        <span className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full bg-blue-500"
          />
          <span className="truncate">{first.battingTeam.name}</span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="truncate">{second.battingTeam.name}</span>
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full bg-amber-500"
          />
        </span>
      </div>
      <dl className="space-y-3 p-3">
        {ROWS.map(({ label, value, text, low }) => {
          const [x, y] = [a, b].map((s) => (s ? value(s) : null));
          const total = (x ?? 0) + (y ?? 0);
          const leads = (mine: number | null, other: number | null) =>
            mine !== null &&
            other !== null &&
            (low ? mine < other : mine > other);
          const show = (s: Stats | null) => (s ? (text?.(s) ?? value(s)) : "–");
          return (
            <div key={label}>
              <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-sm tabular-nums">
                <dd
                  className={cn(
                    leads(x, y) ? "font-bold" : "text-muted-foreground",
                  )}
                >
                  {show(a)}
                </dd>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd
                  className={cn(
                    "text-right",
                    leads(y, x) ? "font-bold" : "text-muted-foreground",
                  )}
                >
                  {show(b)}
                </dd>
              </div>
              <div
                aria-hidden
                className="mt-1 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-muted"
              >
                {total > 0 && (
                  <>
                    <div
                      className="bg-blue-500"
                      style={{ width: `${((x ?? 0) / total) * 100}%` }}
                    />
                    <div className="flex-1 bg-amber-500" />
                  </>
                )}
              </div>
            </div>
          );
        })}
      </dl>
    </SectionCard>
  );
}

export default TeamComparison;
