import { Skeleton } from "@/components/ui/skeleton";

import { keyClass, padBarClass } from "./styles";

/** Same bar, rows and key sizes as the real pad (shared classes, so they can't drift apart). */
function ScoreButtonsSkeleton() {
  return (
    <div className={padBarClass}>
      <div className="mx-auto w-full max-w-2xl space-y-2">
        {[4, 2, 4].map((keys, row) => (
          <div key={row} className="flex gap-2">
            {Array.from({ length: keys }, (_, i) => (
              <Skeleton key={i} className={keyClass} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default ScoreButtonsSkeleton;
