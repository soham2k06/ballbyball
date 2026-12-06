import type { Extra, WicketKind } from "@/lib/scoring";

import { Button } from "@/components/ui/button";

import ExtraPopover from "./extra-popover";
import ManualScorePopover from "./manual-popover";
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

const DELIVERY_RUNS = [0, 1, 2, 3, 4, 6];

function ScoreButtons({ onScore, onWicket, wicketKinds, onSwapStrike, disabled }: ScoreButtonsProps) {
  return (
    <div className="space-y-4">
      <div className="grid w-full grid-cols-4 justify-center gap-[2px] overflow-hidden rounded-md">
        <ExtraPopover
          label="Byes"
          extra="BYE"
          align="start"
          runOptions={DELIVERY_RUNS.filter((r) => r > 0)}
          onScore={onScore}
          disabled={disabled}
        />
        <ExtraPopover label="WD" extra="WIDE" runOptions={DELIVERY_RUNS} onScore={onScore} disabled={disabled} />
        <ExtraPopover label="NB" extra="NO_BALL" runOptions={DELIVERY_RUNS} onScore={onScore} disabled={disabled} />
        {wicketKinds ? (
          <WicketPopover kinds={wicketKinds} onWicket={onWicket} disabled={disabled} />
        ) : (
          <Button
            size="lg"
            variant="destructive"
            disabled={disabled}
            className="h-20 w-full rounded-none px-4 text-lg font-bold"
            onClick={() => onWicket("BOWLED")}
          >
            OUT
          </Button>
        )}
      </div>

      <div className="flex w-full justify-center gap-2">
        <Button
          disabled={disabled}
          className="hover:bg-bg-emerald-500 h-20 w-full bg-emerald-500 text-lg font-bold text-emerald-50 dark:bg-emerald-600"
          onClick={() => onScore({ runs: 4 })}
        >
          4
        </Button>
        <Button
          disabled={disabled}
          className="h-20 w-full bg-amber-400 text-lg font-bold text-amber-950 hover:bg-amber-400 dark:bg-amber-600 dark:text-amber-50"
          onClick={() => onScore({ runs: 6 })}
        >
          6
        </Button>
      </div>
      <div className="flex w-full justify-center gap-2">
        {[0, 1, 2].map((runs) => (
          <Button
            key={runs}
            disabled={disabled}
            variant="secondary"
            className="h-20 w-full text-lg text-muted-foreground"
            onClick={() => onScore({ runs })}
          >
            {runs}
          </Button>
        ))}
        <ManualScorePopover
          onRuns={(runs) => onScore({ runs })}
          onSwapStrike={onSwapStrike}
          disabled={disabled}
        />
      </div>
    </div>
  );
}

export default ScoreButtons;
