import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface CompareRow {
  label: string;
  /** Null when there's nothing to compare, e.g. a side yet to bat. */
  values: [number | null, number | null];
  /** Shown instead of the bare numbers. */
  text?: [ReactNode, ReactNode];
  /** Fewer is better. */
  low?: boolean;
}

/** Whose colour is whose, above the rows. */
export function CompareNames({ names }: { names: [ReactNode, ReactNode] }) {
  return (
    <div className="flex justify-between gap-4 px-4 pt-3 text-sm font-semibold">
      <span className="flex min-w-0 items-center gap-1.5">
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full bg-blue-500"
        />
        <span className="truncate">{names[0]}</span>
      </span>
      <span className="flex min-w-0 items-center gap-1.5">
        <span className="truncate">{names[1]}</span>
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full bg-amber-500"
        />
      </span>
    </div>
  );
}

type Values = CompareRow["values"];

/** Which side has the better number: 0, 1, or null when level or not comparable. */
export function betterSide({
  values: [x, y],
  low,
}: Pick<CompareRow, "values" | "low">): 0 | 1 | null {
  if (x === null || y === null || x === y) return null;
  return x < y === !!low ? 0 : 1;
}

/** Bar length for one side: the better number fills its half, so longer always means better. */
function strength([x, y]: Values, side: 0 | 1, low?: boolean) {
  const [mine, other] = side ? [y, x] : [x, y];
  if (mine === null) return 0;
  if (low)
    return mine === 0 || other === null ? 100 : Math.min(1, other / mine) * 100;
  const top = Math.max(mine, other ?? 0);
  return top > 0 ? (mine / top) * 100 : 0;
}

const FILL = ["bg-blue-500", "bg-amber-500"];

/** Two sides, number by number, with bars growing out from the middle. The better one of each row stands out. */
export function CompareRows({ rows }: { rows: CompareRow[] }) {
  return (
    <dl className="space-y-3.5 p-4">
      {rows.map((row) => {
        const { label, values, text, low } = row;
        const better = betterSide(row);
        const value = (side: 0 | 1) => (
          <dd
            className={cn(
              "truncate text-base",
              side && "text-right",
              better === side
                ? "font-bold"
                : "font-medium text-muted-foreground",
            )}
          >
            {text?.[side] ?? values[side] ?? "–"}
          </dd>
        );
        return (
          <div key={label}>
            <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 tabular-nums">
              {value(0)}
              <dt className="text-center text-xs text-muted-foreground">
                {label}
                {low && <span className="opacity-70"> (lower is better)</span>}
              </dt>
              {value(1)}
            </div>
            <div aria-hidden className="mt-1 grid grid-cols-2 gap-1">
              {([0, 1] as const).map((side) => (
                <div
                  key={side}
                  className={cn(
                    "flex h-1.5 overflow-hidden rounded-full bg-muted",
                    side === 0 && "justify-end",
                  )}
                >
                  <div
                    className={cn(
                      "rounded-full",
                      FILL[side],
                      better !== null && better !== side && "opacity-40",
                    )}
                    style={{ width: `${strength(values, side, low)}%` }}
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </dl>
  );
}
