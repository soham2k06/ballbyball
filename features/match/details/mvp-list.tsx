import { useState } from "react";

import type { MatchState } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { PlayerPerformance } from "@/types";

import CapBadge from "@/components/cap-badge";
import PointsGuide from "@/components/points-guide";
import { Button } from "@/components/ui/button";

import { PlayerName } from "@/features/players/profile/player-profile";

import PerformanceLine from "./performance-line";
import SectionCard from "./section-card";

/** Shown before "Show all". */
const TOP = 5;

/** Everyone's MVP points in the match, so people can see how close they came. */
function MvpList({
  ranking,
  state,
}: {
  ranking: PlayerPerformance[];
  state: MatchState;
}) {
  const [showAll, setShowAll] = useState(false);
  const best = ranking[0]?.points ?? 0;
  const rows = showAll ? ranking : ranking.slice(0, TOP);

  return (
    <SectionCard
      title="MVP points"
      aside={<PointsGuide scope="match" className="-my-1" />}
    >
      <ol className="divide-y">
        {rows.map((p, i) => {
          const points = p.points ?? 0;
          return (
            // A player on both teams has a line for each side.
            <li
              key={`${p.playerId}-${p.team}`}
              className="relative flex items-center gap-3 px-3 py-2.5"
            >
              <span
                className={cn(
                  "w-5 shrink-0 text-center text-sm font-semibold tabular-nums",
                  i
                    ? "text-muted-foreground"
                    : "text-amber-600 dark:text-amber-400",
                )}
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium">
                    <PlayerName id={p.playerId} name={p.name} fill />
                    <CapBadge playerId={p.playerId} className="mx-1" />{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({p.team})
                    </span>
                  </p>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {points}
                  </span>
                </div>
                <p className="text-xs tabular-nums text-muted-foreground">
                  <PerformanceLine player={p} state={state} />
                </p>
                <div
                  aria-hidden
                  className="mt-1.5 h-1 overflow-hidden rounded-full bg-muted"
                >
                  <div
                    className={cn(
                      "h-full rounded-full",
                      i ? "bg-primary/60" : "bg-amber-500",
                    )}
                    style={{
                      width: `${best > 0 ? Math.max(0, (points / best) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {ranking.length > TOP && (
        <div className="border-t p-1">
          <Button
            variant="ghost"
            className="h-10 w-full"
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? "Show less" : `Show all ${ranking.length} players`}
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

export default MvpList;
