import { useState } from "react";

import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export interface Column<T> {
  key: string;
  /** Short header shown in the table. */
  label: string;
  /** Full name, used for the tooltip and the legend. */
  title?: string;
  value: (row: T) => React.ReactNode;
}

const MEDALS = ["bg-amber-400 text-amber-950", "bg-slate-300 text-slate-900", "bg-orange-300 text-orange-950"];

/**
 * Leaderboard: rank + player pinned on the left, the ranking stat highlighted,
 * the rest scrolls sideways on small screens.
 */
export function RecordsTable<T>({
  title,
  action,
  rows,
  rowKey,
  name,
  primary,
  columns,
  isLoading,
  initialCount = 10,
  className,
}: {
  /** Left out inside a sheet, which has its own title. */
  title?: string;
  /** Shown at the end of the title bar, such as an info button. */
  action?: React.ReactNode;
  rows: T[];
  // eslint-disable-next-line no-unused-vars
  rowKey: (row: T, index: number) => string;
  // eslint-disable-next-line no-unused-vars
  name: (row: T) => string;
  /** The stat the table is ranked by. */
  primary: Column<T>;
  columns: Column<T>[];
  isLoading: boolean;
  /** Rows shown before "Show all"; Infinity shows every row. */
  initialCount?: number;
  className?: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? rows : rows.slice(0, initialCount);
  const legend = [primary, ...columns].filter((c) => c.title && c.title !== c.label);

  return (
    <section className={cn("overflow-hidden rounded-xl border bg-card", className)}>
      {title && (
        <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          {action}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : !rows.length ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">No records for this period yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="sticky left-0 z-[1] border-b bg-muted px-3 py-2.5 text-left font-medium">Player</th>
                  <th
                    title={primary.title}
                    className="border-b bg-primary/10 px-3 py-2.5 text-right font-semibold text-primary"
                  >
                    {primary.label}
                  </th>
                  {columns.map((c) => (
                    <th
                      key={c.key}
                      title={c.title}
                      className="whitespace-nowrap border-b bg-muted px-3 py-2.5 text-right font-medium"
                    >
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((row, i) => (
                  <tr key={rowKey(row, i)} className="group">
                    <td className="sticky left-0 z-[1] border-b bg-card px-3 py-2 group-hover:bg-muted">
                      <div className="flex w-32 items-center gap-2 sm:w-44">
                        <span
                          className={cn(
                            "flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums",
                            MEDALS[i] ?? "text-muted-foreground",
                          )}
                        >
                          {i + 1}
                        </span>
                        <span className="truncate font-medium">{name(row)}</span>
                      </div>
                    </td>
                    <td className="border-b bg-primary/5 px-3 py-2 text-right text-base font-bold tabular-nums group-hover:bg-primary/10">
                      {primary.value(row)}
                    </td>
                    {columns.map((c) => (
                      <td
                        key={c.key}
                        className="whitespace-nowrap border-b px-3 py-2 text-right tabular-nums group-hover:bg-muted"
                      >
                        {c.value(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 p-3 empty:hidden">
            {rows.length > initialCount && (
              <Button variant="outline" size="sm" className="w-full" onClick={() => setShowAll((s) => !s)}>
                {showAll ? "Show top 10" : `Show all ${rows.length}`}
              </Button>
            )}
            {!!legend.length && (
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {legend.map((c) => `${c.label} ${c.title}`).join(" · ")}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

export interface StatItem {
  label: string;
  value: React.ReactNode;
  /** Who holds it, for "best" style stats. */
  by?: string;
}

export function StatGrid({
  title = "Overall stats",
  items,
  isLoading,
}: {
  title?: string;
  items: StatItem[];
  isLoading: boolean;
}) {
  return (
    <section className="mt-4">
      <h2 className="mb-1.5 px-1 text-sm font-semibold text-muted-foreground">{title}</h2>
      {/* One card, dense grid: label over value, the holder's name under it when there is one. */}
      <dl className="grid grid-cols-3 gap-x-3 gap-y-3 rounded-xl border bg-card px-3 py-2.5 sm:grid-cols-5 lg:grid-cols-9">
        {items.map((item) => (
          <div key={item.label} className="min-w-0">
            <dt className="truncate text-[11px] font-medium text-muted-foreground">{item.label}</dt>
            {isLoading ? (
              <Skeleton className="mt-1 h-5 w-10" />
            ) : (
              <dd className="min-w-0">
                <span className="block text-base font-bold tabular-nums leading-snug">{item.value}</span>
                {item.by && (
                  <span className="block truncate text-[11px] leading-tight text-muted-foreground" title={item.by}>
                    {item.by}
                  </span>
                )}
              </dd>
            )}
          </div>
        ))}
      </dl>
    </section>
  );
}
