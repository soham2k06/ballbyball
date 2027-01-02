import { Skeleton } from "@/components/ui/skeleton";

/** A head-to-head still to come: both players, who's on top, four facts and the latest balls. */
function RivalrySkeleton() {
  return (
    <div className="bleed surface flex h-[236px] flex-col justify-between p-4">
      <div className="flex items-center gap-2.5">
        <div className="flex -space-x-2.5">
          <Skeleton className="size-9 rounded-full" />
          <Skeleton className="size-9 rounded-full" />
        </div>
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-3 w-20" />
        </div>
        <Skeleton className="h-6 w-16" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-1.5 rounded-full" />
        <div className="flex justify-between">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-4 w-8" />
            <Skeleton className="h-3 w-14" />
          </div>
        ))}
      </div>
      <div className="flex gap-1.5">
        {Array.from({ length: 9 }, (_, i) => (
          <Skeleton key={i} className="size-7 rounded-full" />
        ))}
      </div>
    </div>
  );
}

export default RivalrySkeleton;
