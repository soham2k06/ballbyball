import { Skeleton } from "@/components/ui/skeleton";

import { DETAILS_PAGE, PAIR } from "./layout";

/** Stand-in for the match page while it loads. */
function DetailsSkeleton() {
  return (
    <div aria-busy aria-label="Loading match" className={DETAILS_PAGE}>
      <Skeleton className="h-[230px] rounded-2xl sm:h-64" />
      <Skeleton className="h-11 rounded-none" />
      <div className={PAIR}>
        <Skeleton className="h-[86px] rounded-xl" />
        <Skeleton className="h-[86px] rounded-xl" />
      </div>
      <div className={PAIR}>
        <Skeleton className="h-[158px] rounded-xl" />
        <Skeleton className="h-[158px] rounded-xl" />
      </div>
    </div>
  );
}

export default DetailsSkeleton;
