import { useState } from "react";

import { ArrowLeftRight } from "lucide-react";

import type { Extra, WicketKind } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

import { keyClass, padBarClass, runButtonClass } from "./styles";
import WicketPopover from "./wickets-popover";

export interface ScoreInput {
  runs: number;
  extra?: Extra | null;
}

interface ScoreButtonsProps {
  // eslint-disable-next-line no-unused-vars
  onScore: (input: ScoreInput) => void;
  // eslint-disable-next-line no-unused-vars
  onWicket: (kind: WicketKind) => void;
  /** Dismissal types to offer; without it a single OUT button reports "BOWLED". */
  wicketKinds?: WicketKind[];
  onSwapStrike?: () => void;
  disabled?: boolean;
}

const EXTRAS: { extra: Extra; label: string; hint: string; penalty: number }[] = [
  { extra: "BYE", label: "Byes", hint: "Runs taken without the bat", penalty: 0 },
  { extra: "WIDE", label: "Wide", hint: "Runs taken off the wide. 1 penalty run is added.", penalty: 1 },
  { extra: "NO_BALL", label: "No ball", hint: "Runs off the bat. 1 penalty run is added.", penalty: 1 },
];

const RUNS = [4, 6, 0, 1, 2];
/** What "More" shows instead, up to the most one ball can take. */
const MORE_RUNS = [3, 5, 7, 8, 9];

/**
 * Three rows of keys that never move, fixed to the bottom of the screen. Choosing
 * an extra changes what the run keys mean, and More swaps in the rarer runs.
 */
function ScoreButtons({ onScore, onWicket, wicketKinds, onSwapStrike, disabled }: ScoreButtonsProps) {
  const [picked, setPicked] = useState<Extra | null>(null);
  const [more, setMore] = useState(false);
  const extra = EXTRAS.find((e) => e.extra === picked);

  function reset() {
    setPicked(null);
    setMore(false);
  }

  const runs = more ? MORE_RUNS : RUNS;
  // Swapping strike takes a place of its own in the last row.
  const firstRow = more ? (onSwapStrike ? 4 : 3) : 2;

  const runKey = (n: number) => (
    <Button
      key={n}
      variant="secondary"
      // A bye is a run without the bat, so there's no such thing as none.
      disabled={disabled || (picked === "BYE" && n === 0)}
      aria-label={`${extra ? `${extra.label}, ` : ""}${n} run${n === 1 ? "" : "s"}`}
      className={cn(keyClass, "min-w-0 flex-1 bg-pad text-3xl font-bold hover:bg-pad/80", runButtonClass(n))}
      onClick={() => {
        onScore({ runs: n, extra: picked });
        reset();
      }}
    >
      <span className={cn("leading-none", extra && "text-2xl leading-none")}>{n}</span>
      {extra && (
        <span className="mt-1 text-[11px] font-medium leading-none opacity-80">adds {n + extra.penalty}</span>
      )}
    </Button>
  );

  return (
    <div className={padBarClass}>
      <div className="mx-auto w-full max-w-2xl space-y-2">
        {(extra || more) && (
          <div className="flex min-h-8 items-center justify-between gap-2 pl-1">
            <p role="status" className="text-xs text-muted-foreground sm:text-sm">
              {extra?.hint ?? "Runs off the bat"}
            </p>
            <Button variant="ghost" size="sm" className="shrink-0 font-semibold text-primary" onClick={reset}>
              Cancel
            </Button>
          </div>
        )}
        <div className="grid grid-cols-4 gap-2">
          {EXTRAS.map((e) => (
            <Button
              key={e.extra}
              variant="secondary"
              disabled={disabled}
              aria-pressed={picked === e.extra}
              // A second tap goes back to runs off the bat.
              onClick={() => setPicked(picked === e.extra ? null : e.extra)}
              className={cn(
                keyClass,
                "bg-pad font-semibold hover:bg-pad/80",
                picked === e.extra && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {e.label}
            </Button>
          ))}
          {wicketKinds ? (
            <WicketPopover
              kinds={wicketKinds}
              onWicket={(kind) => {
                reset();
                onWicket(kind);
              }}
              disabled={disabled}
            />
          ) : (
            <Button
              variant="destructive"
              disabled={disabled}
              className={cn(keyClass, "bg-red-600 text-lg font-bold text-white hover:bg-red-600/90")}
              onClick={() => {
                reset();
                onWicket("BOWLED");
              }}
            >
              Out
            </Button>
          )}
        </div>
        <div className="flex gap-2">{runs.slice(0, firstRow).map(runKey)}</div>
        <div className="flex gap-2">
          {runs.slice(firstRow).map(runKey)}
          {more && onSwapStrike && (
            <Button
              variant="secondary"
              disabled={disabled}
              className={cn(keyClass, "min-w-0 flex-1 gap-1 bg-pad text-xs font-semibold hover:bg-pad/80")}
              onClick={() => {
                onSwapStrike();
                reset();
              }}
            >
              <ArrowLeftRight className="size-5" />
              Swap strike
            </Button>
          )}
          <Button
            variant="secondary"
            disabled={disabled}
            aria-expanded={more}
            title={more ? undefined : "Other runs and swapping strike"}
            className={cn(
              keyClass,
              "min-w-0 flex-1 bg-pad font-semibold hover:bg-pad/80",
              more && "bg-primary text-primary-foreground hover:bg-primary",
            )}
            onClick={() => setMore(!more)}
          >
            {more ? "Back" : "More"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default ScoreButtons;
