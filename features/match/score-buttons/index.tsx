import type { Extra, WicketKind } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";

import ExtraPopover from "./extra-popover";
import ManualScorePopover from "./manual-popover";
import { boundaryKeyClass, keyClass, runButtonClass } from "./styles";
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
    <div className="grid grid-cols-4 gap-2">
      <ExtraPopover
        label="Byes"
        title="Byes"
        hint="Runs taken without the bat"
        extra="BYE"
        align="start"
        runOptions={DELIVERY_RUNS.filter((r) => r > 0)}
        onScore={onScore}
        disabled={disabled}
      />
      <ExtraPopover
        label="Wide"
        title="Wide"
        hint="Runs taken off the wide. 1 penalty run is added."
        extra="WIDE"
        runOptions={DELIVERY_RUNS}
        onScore={onScore}
        disabled={disabled}
      />
      <ExtraPopover
        label="No ball"
        title="No ball"
        hint="Runs off the bat. 1 penalty run is added."
        extra="NO_BALL"
        runOptions={DELIVERY_RUNS}
        onScore={onScore}
        disabled={disabled}
      />
      {wicketKinds ? (
        <WicketPopover kinds={wicketKinds} onWicket={onWicket} disabled={disabled} />
      ) : (
        <Button
          variant="destructive"
          disabled={disabled}
          className={cn(keyClass, "text-lg font-bold")}
          onClick={() => onWicket("BOWLED")}
        >
          Out
        </Button>
      )}

      {[4, 6].map((runs) => (
        <Button
          key={runs}
          disabled={disabled}
          className={cn(keyClass, boundaryKeyClass, "text-3xl font-bold", runButtonClass(runs))}
          onClick={() => onScore({ runs })}
        >
          {runs}
        </Button>
      ))}

      {[0, 1, 2].map((runs) => (
        <Button
          key={runs}
          disabled={disabled}
          variant="secondary"
          className={keyClass}
          onClick={() => onScore({ runs })}
        >
          {runs}
        </Button>
      ))}
      <ManualScorePopover onRuns={(runs) => onScore({ runs })} onSwapStrike={onSwapStrike} disabled={disabled} />
    </div>
  );
}

export default ScoreButtons;
