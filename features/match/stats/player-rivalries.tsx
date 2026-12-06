import { useState } from "react";

import { buildRivalries, type Ball } from "@/lib/scoring";
import type { RivalriesResult } from "@/types";

import RivalryCard from "@/features/rivalries/rivalry-card";

import { Dialog, DialogContent } from "@/components/ui/dialog";

interface PlayerRivalriesProps {
  /** Balls of one innings. */
  balls: Ball[];
  nameOf: (id: string) => string;
}

function PlayerRivalries({ balls, nameOf }: PlayerRivalriesProps) {
  const rivalries = buildRivalries(balls, nameOf);

  const [showingRivalry, setShowingRivalry] = useState<RivalriesResult | null>(
    null,
  );

  return (
    <>
      <ul className="max-h-[calc(100dvh-160px)] min-h-96 overflow-y-auto p-2">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-6">
          {rivalries.map((rivalry, i) => (
              <li
                key={i}
                className="flex cursor-pointer items-center justify-between rounded-md border p-2"
                onClick={() => setShowingRivalry(rivalry)}
              >
                <p>
                  <span className="font-semibold">{rivalry.batsman}</span> vs{" "}
                  {rivalry.bowler}
                </p>
                <p className="text-sm">
                  {rivalry.runs}
                  {rivalry.wickets === 0 && "*"} ({rivalry.balls})
                </p>
              </li>
            ))}
        </div>
      </ul>
      <Dialog
        open={!!showingRivalry}
        onOpenChange={() => setShowingRivalry(null)}
      >
        <DialogContent>
          {showingRivalry && (
            <RivalryCard rivalry={showingRivalry} inMatch player={null} />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default PlayerRivalries;
