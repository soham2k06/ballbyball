import { Skeleton } from "./ui/skeleton";

/** Two-sided percentage bar (left = primary blue, right = amber). */
function ProgressSplit({
  points,
  title,
  labels,
  isLoading,
}: {
  points: [number, number];
  title: string;
  /** Names for the two sides, shown under the bar. */
  labels?: [string, string];
  isLoading?: boolean;
}) {
  const [a, b] = points;
  const total = a + b || 1;
  const left = Math.min(Math.max((a / total) * 100, 6), 94);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-semibold tabular-nums text-primary">{isLoading ? "–" : `${a}%`}</span>
        <span className="font-medium text-muted-foreground">{title}</span>
        <span className="font-semibold tabular-nums text-amber-600 dark:text-amber-400">
          {isLoading ? "–" : `${b}%`}
        </span>
      </div>
      {isLoading ? (
        <Skeleton className="h-2 w-full rounded-full" />
      ) : (
        <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
          <div className="rounded-l-full bg-primary" style={{ width: `${left}%` }} />
          <div className="flex-1 rounded-r-full bg-amber-500" />
        </div>
      )}
      {labels && (
        <div className="flex justify-between gap-2 text-[11px] text-muted-foreground">
          <span className="truncate">{labels[0]}</span>
          <span className="truncate text-right">{labels[1]}</span>
        </div>
      )}
    </div>
  );
}

export default ProgressSplit;
