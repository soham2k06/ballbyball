import { useEffect, useState } from "react";

import { CheckCircle2, Circle, RefreshCw } from "lucide-react";

import { TOSS_MS, TOSS_REST_MS } from "@/lib/coin-toss";
import { cn } from "@/lib/utils";

import { Initials } from "@/components/list-page";
import { Button } from "@/components/ui/button";

import CoinToss from "./coin-toss";

interface BatFirstProps {
  teams: { id: string; name: string }[];
  value: string | undefined;
  /** Called with the toss winner as soon as the coin goes up, so leaving early still keeps the result. */
  onToss: (teamId: string) => void;
  /** The team was tapped. */
  onPick: (teamId: string) => void;
}

/** Which team bats first: tap one, or toss a coin for it. */
function BatFirst({ teams, value, onToss, onPick }: BatFirstProps) {
  const [toss, setToss] = useState<{ id: number; winner: string; landed: boolean } | null>(null);
  const tossId = toss?.id;

  // One pair of timers per throw.
  useEffect(() => {
    if (!tossId) return;
    const land = setTimeout(() => setToss((t) => t && { ...t, landed: true }), TOSS_MS);
    const clear = setTimeout(() => setToss(null), TOSS_MS + TOSS_REST_MS);
    return () => {
      clearTimeout(land);
      clearTimeout(clear);
    };
  }, [tossId]);

  // Already decided while the coin is in the air, but not told.
  const waiting = !!toss && !toss.landed;
  const chosen = teams.find((t) => t.id === value);

  function throwCoin() {
    const winner = teams[Math.random() < 0.5 ? 0 : 1];
    if (!winner) return;
    setToss({ id: Date.now(), winner: winner.id, landed: false });
    onToss(winner.id);
  }

  return (
    <div className="space-y-2">
      {teams.map((team) => {
        const on = team.id === value && !waiting;
        return (
          <button
            key={team.id}
            type="button"
            aria-pressed={on}
            onClick={() => {
              setToss(null);
              onPick(team.id);
            }}
            className={cn(
              "flex w-full min-w-0 items-center gap-3 rounded-2xl border p-3 text-left transition-colors",
              on ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-muted",
            )}
          >
            <Initials name={team.name} className="size-11 text-sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{team.name}</span>
              <span className="block text-sm text-muted-foreground">
                {waiting ? "Waiting for the coin" : on ? "Batting first" : chosen ? "Bowling first" : "Tap to choose"}
              </span>
            </span>
            {on ? (
              <CheckCircle2 aria-hidden className="size-6 shrink-0 text-primary" />
            ) : (
              <Circle aria-hidden className="size-6 shrink-0 text-border" />
            )}
          </button>
        );
      })}

      {/* Always as tall as the coin's flight, so the dialog doesn't jump when it's thrown. */}
      <div className="flex h-[148px] items-center justify-center">
        {toss ? (
          <CoinToss
            key={toss.id}
            first={teams[0].name}
            second={teams[1].name}
            firstWins={toss.winner === teams[0].id}
          />
        ) : (
          <Button type="button" variant="outline" onClick={throwCoin}>
            <RefreshCw className="mr-2 size-4" /> Toss a coin
          </Button>
        )}
      </div>
      <p role="status" className="sr-only">
        {toss?.landed && chosen ? `${chosen.name} batting first` : ""}
      </p>
    </div>
  );
}

export default BatFirst;
