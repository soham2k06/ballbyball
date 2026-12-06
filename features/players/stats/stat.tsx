import { Skeleton } from "@/components/ui/skeleton";

export function Stat({
  data,
  dataKey,
  showStar,
  isLoading,
}: {
  dataKey: string;
  data: number | string | undefined;
  showStar?: boolean;
  isLoading?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/60 px-2.5 py-2">
      <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {dataKey}
      </p>
      {isLoading ? (
        <Skeleton className="mt-1 h-6 w-14" />
      ) : (
        <p className="truncate text-lg font-bold tabular-nums">
          {data ?? "-"}
          {showStar && "*"}
        </p>
      )}
    </div>
  );
}
