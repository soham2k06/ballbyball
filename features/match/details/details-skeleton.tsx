import { Skeleton } from "@/components/ui/skeleton";

import { DETAILS_PAGE, PAIR } from "./layout";

/** Stand-in for the match page while it loads. */
function DetailsSkeleton() {
  return (
    <div aria-busy aria-label="Loading match" className={DETAILS_PAGE}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-32" />
      </div>
      <Skeleton className="h-64 rounded-2xl" />
      <Skeleton className="h-11 rounded-none" />
      <div className={PAIR}>
        <Skeleton className="h-[86px] rounded-xl" />
        <Skeleton className="h-[86px] rounded-xl" />
      </div>
      <div className={PAIR}>
        <Skeleton className="h-44 rounded-xl" />
        <Skeleton className="h-44 rounded-xl" />
      </div>
    </div>
  );
}

export default DetailsSkeleton;
