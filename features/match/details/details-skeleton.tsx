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
        {/* The scoreboard: both sides and where the game stands. */}
        <div className="bleed board flex h-[184px] flex-col justify-between p-4 sm:px-6 [&_.animate-pulse]:bg-white/15">
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center justify-between">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-8 w-28" />
            </div>
          ))}
          <div className="border-t border-white/10 pt-4">
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        {/* Player of the match and best fighter. */}
        <div className={PAIR}>
          {[0, 1].map((i) => (
            <div key={i} className="bleed surface flex h-[97px] items-center gap-3 p-4">
              <Skeleton className="size-11 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
        <div className="bleed surface h-[166px] space-y-4 p-4">
          <Skeleton className="h-4 w-32" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex justify-between">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default DetailsSkeleton;
