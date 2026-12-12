import { Target } from "lucide-react";

import { WICKET_META, type WicketKind } from "@/lib/scoring";
import { cn } from "@/lib/utils";

const COLORS: Partial<Record<WicketKind, string>> = {
  BOWLED: "bg-rose-500",
  CAUGHT: "bg-primary",
  CAUGHT_AND_BOWLED: "bg-sky-400",
  LBW: "bg-amber-500",
  RUN_OUT: "bg-emerald-500",
  STUMPED: "bg-violet-500",
  HIT_WICKET: "bg-slate-400",
};

/** How the player gets out, as one stacked bar with a legend. */
export function Dismissals({ dismissals }: { dismissals: Partial<Record<WicketKind, number>> }) {
  const rows = (Object.entries(dismissals) as [WicketKind, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((a, [, n]) => a + n, 0);
  if (!total) return null;

  return (
    <section>
      <h4 className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold">
        <Target className="size-4 text-primary" /> How they get out
      </h4>
      <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label="Dismissals by kind">
        {rows.map(([kind, n]) => (
          <div key={kind} className={cn("first:rounded-l-full last:rounded-r-full", COLORS[kind])} style={{ width: `${(n / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {rows.map(([kind, n]) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", COLORS[kind])} />
            {WICKET_META[kind].label}
            <span className="font-semibold tabular-nums">{n}</span>
            <span className="text-muted-foreground tabular-nums">({Math.round((n / total) * 100)}%)</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
