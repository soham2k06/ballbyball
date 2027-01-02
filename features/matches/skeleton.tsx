import { Skeleton } from "@/components/ui/skeleton";

/** A match card still to come: status, name, both scores and the result line. */
function MatchSkeleton() {
  return (
    <li className="surface flex h-[240px] flex-col px-4 pb-4 pt-2">
      <div className="flex min-h-10 items-center justify-between">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-5 w-1.5" />
      </div>
      <Skeleton className="mt-2 h-5 w-1/2" />
      <Skeleton className="mt-2 h-3.5 w-2/5" />
      <div className="mt-5 space-y-3.5">
        {["w-24", "w-32"].map((name) => (
          <div key={name} className="flex items-center gap-2.5">
            <Skeleton className="size-2.5 rounded-full" />
            <Skeleton className={`h-4 ${name}`} />
            <Skeleton className="ml-auto h-5 w-20" />
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-center justify-between border-t pt-3.5">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-4 w-20" />
      </div>
    </li>
  );
}

export default MatchSkeleton;
