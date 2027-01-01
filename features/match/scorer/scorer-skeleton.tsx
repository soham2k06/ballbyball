import { cn } from "@/lib/utils";

import { LIVE_COLUMN, MATCH_PAGE } from "@/features/match/details/layout";
import MatchHeader from "@/features/match/match-header";
import ScoreButtonsSkeleton from "@/features/match/score-buttons/skeleton";
import { padBarClass } from "@/features/match/score-buttons/styles";

import { Skeleton } from "@/components/ui/skeleton";

/** How far the match is, if known: each stage has more on the board than the last. */
type Stage = "new" | "first" | "chase";

/** The score board's height at each stage. */
const BOARD = { new: "h-[176px]", first: "h-[212px]", chase: "h-[267px]" };

/** Picking the opening batters, which a match starts with. */
function PickCardSkeleton({ players }: { players: number }) {
  return (
    <section className="bleed surface p-4">
      <Skeleton className="h-[22px] w-40" />
      <Skeleton className="mt-1 h-[19px] w-56" />
      <div className={cn("mt-3 grid gap-2", players > 5 && "sm:grid-cols-2")}>
        {Array.from({ length: players }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-2xl" />
        ))}
      </div>
    </section>
  );
}

/**
 * The scorer screen as plain blocks, each as tall as what replaces it, so
 * nothing jumps when the match arrives.
 */
function ScorerSkeleton({ stage, squadSize = 6 }: { stage: Stage; squadSize?: number }) {
  return (
    <div aria-busy aria-label="Loading scorer" className="flex min-h-dvh flex-col bg-page">
      <MatchHeader title={<Skeleton className="h-5 w-40" />}>
        <div className="flex h-11 items-center gap-3 px-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-4 flex-1 sm:max-w-20" />
          ))}
        </div>
      </MatchHeader>
      <div className={MATCH_PAGE}>
        <div className={LIVE_COLUMN}>
          <div className={cn("bleed board", BOARD[stage])} />
          {stage === "new" ? (
            <PickCardSkeleton players={squadSize} />
          ) : (
            // Both batters and the bowler.
            <Skeleton className="bleed h-[147px] rounded-none sm:rounded-2xl" />
          )}
        </div>
      </div>
      {/* The pad comes once the openers are picked. */}
      {stage === "new" ? (
        <div className={padBarClass}>
          <Skeleton className="mx-auto h-12 w-full max-w-2xl rounded-full" />
        </div>
      ) : (
        <ScoreButtonsSkeleton />
      )}
    </div>
  );
}

export default ScorerSkeleton;
