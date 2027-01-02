import { Link } from "@tanstack/react-router";

import { ChevronRight, TrendingUp } from "lucide-react";

import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import type { HistoryFilter } from "@/lib/history";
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
  filter,
  onNavigate,
  onShowAll,
}: {
  playerId: string;
  filter?: HistoryFilter;
  /** Called when a match is opened, e.g. to close the dialog this is in. */
  onNavigate?: () => void;
  /** Adds a "View all matches" button beside the title. */
  onShowAll?: () => void;
}) {
  const userRef = useUserRef();
  const { data, isLoading } = usePlayerMatches(playerId, filter);
  const recent = (data ?? []).filter(played).slice(0, FORM_SIZE);

  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold">
          <TrendingUp className="size-4 text-primary" /> Form
        </h4>
        {onShowAll && (
          <button
            type="button"
            onClick={onShowAll}
            // Taller than it looks, for an easy tap.
            className="-my-2.5 flex h-10 items-center gap-0.5 rounded-full pl-3 text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            View all matches <ChevronRight className="size-4" />
          </button>
        )}
      </div>
      <ul className="grid grid-cols-5 gap-1.5">
        {isLoading
          ? [...Array(FORM_SIZE)].map((_, i) => (
              // Same box model as a real tile (padding + two text lines), so nothing jumps on load.
              <li
                key={i}
                aria-hidden
                className="flex flex-col items-center justify-center gap-0 rounded-xl bg-muted/60 px-1 pb-2.5 pt-2"
              >
                <span className="flex h-[17.5px] items-center">
                  <Skeleton className="h-3.5 w-7" />
                </span>
                <span className="flex h-[13.75px] items-center">
                  <Skeleton className="h-2.5 w-9" />
                </span>
              </li>
            ))
          : !recent.length ? (
              // As tall as a tile, so an empty form doesn't shrink what's around it.
              <li className="col-span-5 flex h-[49.25px] items-center justify-center rounded-xl bg-muted/60 text-sm text-muted-foreground">
                No matches yet
              </li>
            ) : recent.map((m) => {
              const batted =
                m.batScore.totalBalls > 0 || m.batScore.wickets > 0;
              const bowled = m.bowlScore.totalBalls > 0;
              return (
                <li key={`${m.id}-${m.team ?? ""}`} className="min-w-0">
                  <Link
                    to="/match/$matchId"
                params={{ matchId: m.id }}
                search={{ user: userRef ?? undefined }}
                    onClick={onNavigate}
                    title={`${m.name}${m.team ? ` (for ${m.team})` : ""} · ${m.winInfo}`}
                    aria-label={`${m.name}: ${m.winInfo}`}
                    className={cn(
                      "relative flex h-full flex-col items-center justify-center overflow-hidden rounded-xl px-1 pb-2.5 pt-2 text-center tabular-nums transition-opacity active:opacity-70",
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
                        ? `${m.bowlScore.runs}/${m.bowlScore.wickets}`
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
