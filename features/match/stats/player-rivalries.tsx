import { useMemo, useState } from "react";

import { ChevronRight, Search } from "lucide-react";

import { buildRivalries, type Ball } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { RivalriesResult } from "@/types";

import RivalryCard from "@/features/rivalries/rivalry-card";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

interface PlayerRivalriesProps {
  /** Balls of one innings. */
  balls: Ball[];
  // eslint-disable-next-line no-unused-vars
  nameOf: (id: string) => string;
  /** Link to the match, for sharing a head-to-head. */
  shareUrl?: string;
  className?: string;
}

function PlayerRivalries({ balls, nameOf, shareUrl, className }: PlayerRivalriesProps) {
  const rivalries = useMemo(() => buildRivalries(balls, nameOf), [balls, nameOf]);
  const [query, setQuery] = useState("");
  const [showing, setShowing] = useState<RivalriesResult | null>(null);

  const q = query.trim().toLowerCase();
  const visible = q
    ? rivalries.filter((r) => r.batsman.toLowerCase().includes(q) || r.bowler.toLowerCase().includes(q))
    : rivalries;

  if (!rivalries.length)
    return (
      <p className="px-4 py-16 text-center text-sm text-muted-foreground">
        No balls bowled in this innings yet.
      </p>
    );

  return (
    <>
      <div className={cn("mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-4 pb-4", className)}>
        {rivalries.length > 6 && (
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by player"
              className="pl-9"
            />
          </div>
        )}
        <ul className="min-h-0 flex-1 divide-y overflow-y-auto rounded-xl border">
          {visible.map((r) => (
            <li key={`${r.batsmanId}-${r.bowlerId}`}>
              <button
                type="button"
                onClick={() => setShowing(r)}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.batsman}</p>
                  <p className="truncate text-xs text-muted-foreground">vs {r.bowler}</p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <p className="text-sm">
                    <span className="font-bold">{r.runs}</span>
                    <span className="text-xs text-muted-foreground"> ({r.balls})</span>
                  </p>
                  <p
                    className={cn(
                      "text-[11px] font-semibold",
                      r.wickets ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {r.wickets ? "OUT" : `Strike rate ${Math.round(r.strikeRate)}`}
                  </p>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            </li>
          ))}
          {!visible.length && (
            <li className="py-8 text-center text-sm text-muted-foreground">No one matches &ldquo;{query}&rdquo;</li>
          )}
        </ul>
      </div>
      <Dialog open={!!showing} onOpenChange={() => setShowing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Head to head</DialogTitle>
            <DialogDescription>In this innings</DialogDescription>
          </DialogHeader>
          {showing && <RivalryCard rivalry={showing} inMatch player={null} shareUrl={shareUrl} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default PlayerRivalries;
