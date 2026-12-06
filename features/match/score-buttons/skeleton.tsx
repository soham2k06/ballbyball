import { cn } from "@/lib/utils";

import { Skeleton } from "@/components/ui/skeleton";

import { boundaryKeyClass, keyClass } from "./styles";

/** Same grid and key sizes as the real pad (shared classes, so they can't drift apart). */
function ScoreButtonsSkeleton() {
  return (
    <div className="grid grid-cols-4 gap-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={`a${i}`} className={keyClass} />
      ))}
      {Array.from({ length: 2 }, (_, i) => (
        <Skeleton key={`b${i}`} className={cn(keyClass, boundaryKeyClass)} />
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={`c${i}`} className={keyClass} />
      ))}
    </div>
  );
}

export default ScoreButtonsSkeleton;
