import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors RivalryCard's layout so nothing shifts when data arrives. */
function RivalryCardSkeleton() {
  return (
    <li className="rounded-xl border bg-card p-3 shadow-sm" aria-hidden>
      {/* Batter · VS · Bowler */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex h-[15px] items-center">
            <Skeleton className="h-2.5 w-10" />
          </div>
          <div className="flex h-6 items-center">
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
        <Skeleton className="h-[19px] w-8 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col items-end">
          <div className="flex h-[15px] items-center">
            <Skeleton className="h-2.5 w-10" />
          </div>
          <div className="flex h-6 items-center">
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </div>

      {/* Runs / Balls / SR / Outs */}
      <div className="mt-3 grid grid-cols-4 gap-1 rounded-lg bg-muted/50 py-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center">
            <div className="flex h-[22.5px] items-center">
              <Skeleton className="h-5 w-6" />
            </div>
            <div className="flex h-[15px] items-center">
              <Skeleton className="h-2.5 w-8" />
            </div>
          </div>
        ))}
      </div>

      {/* boundaries · dots / matches */}
      <div className="mt-2 flex h-4 items-center justify-between">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-14" />
      </div>

      {/* On top */}
      <div className="mt-3 space-y-1.5">
        <div className="flex h-4 items-center justify-between">
          <Skeleton className="h-3 w-7" />
          <Skeleton className="h-3 w-12" />
          <Skeleton className="h-3 w-7" />
        </div>
        <Skeleton className="h-2 w-full rounded-full" />
      </div>

      {/* Recent balls */}
      <div className="mt-3">
        <div className="mb-1 flex h-[15px] items-center">
          <Skeleton className="h-2.5 w-16" />
        </div>
        <div className="flex gap-1.5 pb-1">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="size-6 rounded-full" />
          ))}
        </div>
      </div>
    </li>
  );
}

export default RivalryCardSkeleton;
