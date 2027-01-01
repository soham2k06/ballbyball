import { useState, type ReactNode } from "react";

import { ArrowDown, ArrowUp } from "lucide-react";

import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { PlayerName } from "@/features/players/profile/player-profile";

import { sortRows, type Column } from "./sort-rows";

export type { Column };

const FIRST_ROWS = 25;

/**
 * Leaderboard: rank and player stay put on the left while the numbers slide under
 * them. Tapping a heading sorts by it, best first; tapping it again turns it round.
 */
export function RecordsTable<T>({
  title,
  action,
  rows,
  rowKey,
  player,
  columns,
  isLoading = false,
}: {
  /** Left out inside a sheet, which has its own title and shows every row. */
  title?: string;
  /** Shown at the end of the title bar, such as an info button. */
  action?: ReactNode;
  /** Already ranked by the first column. */
  rows: T[];
  rowKey: (row: T, index: number) => string;
  player: (row: T) => { id: string; name: string };
  columns: Column<T>[];
  isLoading?: boolean;
}) {
  const [sort, setSort] = useState<{ key: string; flipped: boolean } | null>(null);
  const [all, setAll] = useState(!title);
  const active = sort?.key ?? columns[0].key;
  const sorted = sort ? sortRows(rows, columns.find((c) => c.key === sort.key)!, sort.flipped) : rows;
  const visible = all ? sorted : sorted.slice(0, FIRST_ROWS);
  const legend = columns.filter((c) => c.title);

  return (
    <section aria-busy={isLoading} className={cn(title && "bleed surface overflow-hidden")}>
      {title && (
        <div className="flex min-h-14 items-center justify-between gap-2 px-4 pb-1 pt-2.5">
          <div>
            <h2 className="font-semibold">{title}</h2>
            <p className="text-xs text-muted-foreground">Tap a heading to sort, slide for more</p>
          </div>
          {action}
        </div>
      )}

      {isLoading ? (
        // The heading row, then rows as tall as the real ones.
        <div className="divide-y">
          {Array.from({ length: 11 }, (_, i) => (
            <div key={i} className="flex h-[41px] items-center justify-between gap-4 px-4">
              <Skeleton className={i ? "h-4 w-32" : "h-3 w-16"} />
              <Skeleton className={i ? "h-4 w-40" : "h-3 w-40"} />
            </div>
          ))}
        </div>
      ) : !rows.length ? (
        <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nobody yet</p>
      ) : (
        <>
          {/* The fade says there's more to slide to; the padding keeps the last column clear of it. */}
          <div className="overflow-x-auto [&_tr>:last-child]:pr-4 [mask-image:linear-gradient(to_right,black_calc(100%-1rem),transparent)]">
            <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="sticky left-0 z-[1] border-b bg-card py-2 pl-4 pr-2 text-left font-medium">Player</th>
                  {columns.map((c) => {
                    const on = c.key === active;
                    // Most columns are best at their highest, a few at their lowest.
                    const ascending = !!c.low !== !!(on && sort?.flipped);
                    const Arrow = ascending ? ArrowUp : ArrowDown;
                    return (
                      <th
                        key={c.key}
                        aria-sort={on ? (ascending ? "ascending" : "descending") : undefined}
                        className="border-b p-0 font-medium"
                      >
                        {c.fixed ? (
                          <span className="block px-2.5 text-right">{c.label}</span>
                        ) : (
                          <button
                            type="button"
                            title={c.title}
                            aria-label={`Sort by ${c.title ?? c.label}`}
                            onClick={() => setSort({ key: c.key, flipped: on && !sort?.flipped })}
                            className={cn(
                              "flex h-10 w-full items-center justify-end gap-0.5 whitespace-nowrap px-2.5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                              on && "font-semibold text-primary hover:text-primary",
                            )}
                          >
                            {c.label}
                            {on && <Arrow className="size-3" />}
                          </button>
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="[&>tr:last-child>td]:border-b-0">
                {visible.map((row, i) => {
                  const who = player(row);
                  return (
                    <tr key={rowKey(row, i)}>
                      <td className="sticky left-0 z-[1] border-b bg-card py-0 pl-4 pr-2">
                        <div className="flex w-32 items-center gap-1 sm:w-52">
                          <span
                            className={cn(
                              "w-6 shrink-0 text-xs font-bold text-muted-foreground",
                              i === 0 && "text-amber-600 dark:text-amber-400",
                            )}
                          >
                            {i + 1}
                          </span>
                          <PlayerName {...who} className="min-h-10 min-w-0 truncate font-semibold" />
                        </div>
                      </td>
                      {columns.map((c) => (
                        <td
                          key={c.key}
                          className={cn(
                            "whitespace-nowrap border-b px-2.5 text-right",
                            c.key === active ? "font-bold" : "text-muted-foreground",
                          )}
                        >
                          {c.value(row)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {visible.length < rows.length && (
            <Button variant="ghost" className="h-11 w-full rounded-none border-t text-primary" onClick={() => setAll(true)}>
              Show all {rows.length}
            </Button>
          )}
          {!!legend.length && (
            <p className="border-t px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              {legend.map((c) => `${c.label}: ${c.title}`).join(" · ")}
            </p>
          )}
        </>
      )}
    </section>
  );
}

/** Totals over every player, as a grid of numbers. */
export function StatGrid({
  groups,
  isLoading,
}: {
  groups: { items: [label: string, value: ReactNode][]; className: string }[];
  isLoading: boolean;
}) {
  return (
    <section className="bleed surface px-4 tabular-nums" aria-busy={isLoading}>
      <h2 className="sr-only">Everyone together</h2>
      {groups.map(({ items, className }) => (
        <dl key={items[0][0]} className={cn("grid gap-3 py-3.5 [&+dl]:border-t", className)}>
          {items.map(([label, value]) => (
            <div key={label} className="flex min-w-0 flex-col-reverse">
              <dt className="truncate text-xs text-muted-foreground">{label}</dt>
              <dd className="text-lg font-bold leading-snug">
                {isLoading ? <Skeleton className="my-1 h-[17px] w-10" /> : value}
              </dd>
            </div>
          ))}
        </dl>
      ))}
    </section>
  );
}
