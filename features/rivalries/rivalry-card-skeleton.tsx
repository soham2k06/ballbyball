import { Skeleton } from "@/components/ui/skeleton";

function RivalryCardSkeleton() {
  return (
    <li className="rounded-xl border bg-card p-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 space-y-1">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-5 w-24" />
        </div>
        <div className="flex flex-1 flex-col items-end space-y-1">
          <Skeleton className="h-3 w-10" />
          <Skeleton className="h-5 w-24" />
        </div>
      </div>
      <Skeleton className="mt-3 h-14 w-full rounded-lg" />
      <Skeleton className="mt-3 h-2 w-full rounded-full" />
      <Skeleton className="mt-3 h-6 w-2/3" />
    </li>
  );
}

export default RivalryCardSkeleton;
