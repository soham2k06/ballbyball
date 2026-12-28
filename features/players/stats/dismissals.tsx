import { WICKET_META, type WicketKind } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import { Skeleton } from "@/components/ui/skeleton";

const COLORS: Partial<Record<WicketKind, string>> = {
  BOWLED: "bg-rose-500",
  CAUGHT: "bg-primary",
  CAUGHT_AND_BOWLED: "bg-sky-400",
  LBW: "bg-amber-500",
  RUN_OUT: "bg-emerald-500",
  STUMPED: "bg-violet-500",
  HIT_WICKET: "bg-slate-400",
};

/** Wickets by kind (how they get out, or get others out), as one stacked bar with a legend. */
export function Dismissals({
  dismissals,
}: {
  dismissals: Partial<Record<WicketKind, number>>;
}) {
  const rows = (Object.entries(dismissals) as [WicketKind, number][])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  const total = rows.reduce((a, [, n]) => a + n, 0);
  if (!total) return null;

  return (
    <div>
      <div
        className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
        role="img"
        aria-label="Dismissals by kind"
      >
        {rows.map(([kind, n]) => (
          <div
            key={kind}
            className={cn(
              "first:rounded-l-full last:rounded-r-full",
              COLORS[kind],
            )}
            style={{ width: `${(n / total) * 100}%` }}
          />
        ))}
      </div>
      {/* Room for a second line on phones, where it often wraps. */}
      <ul className="mt-2 flex min-h-9 flex-wrap content-start gap-x-3 gap-y-1 text-xs sm:min-h-0">
        {rows.map(([kind, n]) => (
          <li key={kind} className="flex items-center gap-1.5">
            <span className={cn("size-2 rounded-full", COLORS[kind])} />
            {WICKET_META[kind].label}
            <span className="font-semibold tabular-nums">{n}</span>
            <span className="tabular-nums text-muted-foreground">
              ({Math.round((n / total) * 100)}%)
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The bar with its legend under it, the same height as the real one. */
export function DismissalsSkeleton() {
  return (
    <div>
      <Skeleton className="h-2.5 rounded-full" />
      <div className="mt-2 h-9 sm:h-4">
        <Skeleton className="h-3 w-40" />
      </div>
    </div>
  );
}
