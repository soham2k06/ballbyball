import { Link } from "@tanstack/react-router";

import { ChevronRight, TrendingUp } from "lucide-react";

import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { getOverStr } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import type { PlayerMatches } from "@/types";

import { Skeleton } from "@/components/ui/skeleton";

const FORM_SIZE = 5;

type Rating = "hot" | "ok" | "cold";

/** Rough impact of one match: a run is a point, a wicket is worth 20. */
function rate(m: PlayerMatches): Rating {
  const impact = m.batScore.runs + m.bowlScore.wickets * 20;
  if (impact >= 30) return "hot";
  const duck = m.batScore.wickets > 0 && m.batScore.runs === 0;
  if (duck || impact < 8) return "cold";
  return "ok";
}

const TILE: Record<Rating, string> = {
  hot: "bg-emerald-500/15 ring-1 ring-emerald-500/30",
  ok: "bg-muted/60",
  cold: "bg-rose-500/10",
};

const played = (m: PlayerMatches) =>
  m.batScore.totalBalls > 0 ||
  m.batScore.wickets > 0 ||
  m.bowlScore.totalBalls > 0;

/** Last few matches the player featured in, latest first. */
export function FormGuide({
  playerId,
  onShowAll,
}: {
  playerId: string;
  onShowAll?: () => void;
}) {
  const userRef = useUserRef();
  const { data, isLoading } = usePlayerMatches(playerId);
  const recent = (data ?? []).filter(played).slice(0, FORM_SIZE);

  if (!isLoading && !recent.length) return null;

  return (
    <section>
      <h4 className="mb-1.5 flex items-center justify-between text-sm font-semibold">
        <span className="flex items-center gap-1.5">
          <TrendingUp className="size-4 text-primary" /> Form
        </span>
        {onShowAll && (
          <button
            type="button"
            onClick={onShowAll}
            className="flex items-center gap-0.5 text-xs font-medium text-primary"
          >
            All matches
            <ChevronRight className="size-3.5" />
          </button>
        )}
      </h4>
      <ul className="grid grid-cols-5 gap-1.5">
        {isLoading
          ? [...Array(FORM_SIZE)].map((_, i) => (
              // Same box model as a real tile (padding + two text lines), so nothing jumps on load.
              <li
                key={i}
                aria-hidden
                className="flex flex-col items-center justify-center gap-0 rounded-lg bg-muted/60 px-1 pb-2.5 pt-2"
              >
                <span className="flex h-[17.5px] items-center">
                  <Skeleton className="h-3.5 w-7" />
                </span>
                <span className="flex h-[13.75px] items-center">
                  <Skeleton className="h-2.5 w-9" />
                </span>
              </li>
            ))
          : recent.map((m) => {
              const batted =
                m.batScore.totalBalls > 0 || m.batScore.wickets > 0;
              const bowled = m.bowlScore.totalBalls > 0;
              return (
                <li key={`${m.id}-${m.team ?? ""}`} className="min-w-0">
                  <Link
                    to="/match/$matchId"
                params={{ matchId: m.id }}
                search={{ user: userRef ?? undefined }}
                    title={`${m.name}${m.team ? ` (for ${m.team})` : ""} · ${m.winInfo}`}
                    aria-label={`${m.name}: ${m.winInfo}`}
                    className={cn(
                      "relative flex h-full flex-col items-center justify-center overflow-hidden rounded-lg px-1 pb-2.5 pt-2 text-center tabular-nums transition-opacity active:opacity-70",
                      TILE[rate(m)],
                    )}
                  >
                    <span className="text-sm font-bold leading-tight">
                      {batted
                        ? `${m.batScore.runs}${m.batScore.isNotout ? "*" : ""}`
                        : "–"}
                    </span>
                    <span className="text-[11px] leading-tight text-muted-foreground">
                      {bowled
                        ? `${m.bowlScore.wickets}/${m.bowlScore.runs}`
                        : " "}
                    </span>
                    {bowled && (
                      <span className="sr-only">
                        {" "}
                        in {getOverStr(m.bowlScore.totalBalls)} overs
                      </span>
                    )}
                    {m.hasPlayerWon !== undefined && (
                      <span
                        className={cn(
                          "absolute inset-x-0 bottom-0 h-1",
                          m.hasPlayerWon ? "bg-emerald-500" : "bg-rose-500/70",
                        )}
                        aria-label={m.hasPlayerWon ? "Won" : "Lost"}
                      />
                    )}
                  </Link>
                </li>
              );
            })}
      </ul>
    </section>
  );
}
