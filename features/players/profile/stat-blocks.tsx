import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type StatItem = [label: string, value: ReactNode];

/**
 * Stands in for text that's still loading. It is text, just hidden, so its line
 * is exactly as tall as the real one and nothing moves when that arrives.
 */
export function Blank({ children = "000" }: { children?: string }) {
  return (
    <span
      aria-hidden
      className="animate-pulse select-none rounded bg-primary/10 text-transparent"
    >
      {children}
    </span>
  );
}

/** Real labels with their numbers still to come. */
export const blankStats = (labels: string[]): StatItem[] =>
  labels.map((label) => [label, <Blank key={label} />]);

/** The few numbers that matter most in a card, big and in a row. */
export function Headline({
  stats,
  className,
}: {
  stats: StatItem[];
  className?: string;
}) {
  return (
    <dl className={cn("grid auto-cols-fr grid-flow-col divide-x", className)}>
      {stats.map(([label, value]) => (
        <div
          key={label}
          className="flex min-w-0 flex-col-reverse px-1 py-3 text-center"
        >
          <dt className="truncate text-[11px] text-muted-foreground">
            {label}
          </dt>
          <dd className="truncate text-lg font-bold tabular-nums sm:text-xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A figure with what it came off beside it, e.g. 33* (14). */
export function Figure({ main, off }: { main: ReactNode; off: string }) {
  return (
    <>
      {main}
      {off && (
        // Tight leading: on its lower baseline a full line would make the row taller.
        <span className="ml-0.5 text-[11px] font-normal !leading-none text-muted-foreground sm:text-xs">
          {off}
        </span>
      )}
    </>
  );
}

/** Everything else: quiet label and value rows, two columns when there's room. */
export function StatRows({
  stats,
  className,
}: {
  stats: StatItem[];
  className?: string;
}) {
  return (
    <dl
      className={cn("grid grid-cols-2 gap-x-6 px-3 py-1.5 text-sm", className)}
    >
      {stats.map(([label, value]) => (
        <div
          key={label}
          className="flex items-baseline justify-between gap-2 py-1.5"
        >
          <dt className="truncate text-muted-foreground">{label}</dt>
          <dd className="shrink-0 font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
