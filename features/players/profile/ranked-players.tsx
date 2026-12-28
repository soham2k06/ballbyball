import { useState, type ReactNode } from "react";

import { Link } from "@tanstack/react-router";

import { useUserRef } from "@/lib/hooks/use-user-ref";

import CapBadge from "@/components/cap-badge";
import { Button } from "@/components/ui/button";

import SectionCard from "@/features/match/details/section-card";

import { Blank } from "./stat-blocks";

const TOP = 5;

export interface RankedPlayer {
  id: string;
  name: string;
  /** What they're ranked by, e.g. "18 outs". */
  value: ReactNode;
  valueNote?: ReactNode;
  detail: ReactNode;
}

const LOADING = Array.from({ length: TOP }, (_, i): RankedPlayer => ({
  id: `loading-${i}`,
  name: "Player name",
  value: "00 runs",
  valueNote: "off 00 balls",
  detail: "00 stands · best 00",
}));

/** Other players in order, each opening their profile. */
function RankedPlayers({
  title,
  subtitle,
  players: loaded,
  empty,
}: {
  title: string;
  subtitle?: string;
  /** Undefined while loading. */
  players: RankedPlayer[] | undefined;
  empty: string;
}) {
  const userRef = useUserRef();
  const players = loaded ?? LOADING;
  const show = (text: ReactNode) =>
    loaded ? text : <Blank>{String(text)}</Blank>;
  const [showAll, setShowAll] = useState(false);
  return (
    <SectionCard title={title} subtitle={subtitle}>
      {players.length ? (
        <ol className="divide-y">
          {(showAll ? players : players.slice(0, TOP)).map((p, i) => (
            <li
              key={p.id}
              className="relative flex items-center gap-3 px-3 py-2.5 hover:bg-muted/50"
            >
              <span className="w-4 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {loaded ? (
                    <>
                      {/* The whole row is the target. */}
                      <Link
                        to="/players/$playerId"
                        params={{ playerId: p.id }}
                        search={{ user: userRef ?? undefined }}
                        className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring"
                      >
                        {p.name}
                      </Link>
                      <CapBadge playerId={p.id} className="ml-1" />
                    </>
                  ) : (
                    show(p.name)
                  )}
                </p>
                <p className="truncate text-xs tabular-nums text-muted-foreground">
                  {show(p.detail)}
                </p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-sm font-bold">{show(p.value)}</p>
                {p.valueNote && (
                  <p className="text-xs text-muted-foreground">
                    {show(p.valueNote)}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="px-3 py-6 text-center text-sm text-muted-foreground">
          {empty}
        </p>
      )}
      {players.length > TOP && (
        <div className="border-t">
          <Button
            variant="ghost"
            className="h-10 w-full rounded-none text-primary"
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? "Show less" : `Show all ${players.length}`}
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

export default RankedPlayers;
