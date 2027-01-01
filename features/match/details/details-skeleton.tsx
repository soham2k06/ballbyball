import { Skeleton } from "@/components/ui/skeleton";

import MatchHeader from "@/features/match/match-header";

import { MATCH_PAGE, PAIR } from "./layout";

/** Stand-in for the match page while it loads. */
function DetailsSkeleton() {
  return (
    <div aria-busy aria-label="Loading match" className="flex min-h-dvh flex-col bg-page">
      <MatchHeader title={<Skeleton className="h-5 w-40" />}>
        <div className="flex h-11 items-center gap-3 px-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-4 flex-1 sm:max-w-20" />
          ))}
        </div>
      </MatchHeader>
      <div className={`${MATCH_PAGE} space-y-3`}>
        <div className="bleed board h-[184px]" />
        <div className={PAIR}>
          <Skeleton className="bleed h-[97px] rounded-none sm:rounded-2xl" />
          <Skeleton className="bleed h-[97px] rounded-none sm:rounded-2xl" />
        </div>
        <Skeleton className="bleed h-[166px] rounded-none sm:rounded-2xl" />
      </div>
    </div>
  );
}

export default DetailsSkeleton;
