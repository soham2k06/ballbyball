import { cn } from "@/lib/utils";

export const OVER_PRESETS = [6, 8, 10, 12];

interface OverPresetsProps {
  value: number;
  onPick: (overs: number) => void;
  disabled?: boolean;
  /** Presets below this are disabled. */
  min?: number;
}

/** Big tappable blocks for the common overs counts. */
function OverPresets({ value, onPick, disabled, min = 1 }: OverPresetsProps) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {OVER_PRESETS.map((n) => (
        <button
          key={n}
          type="button"
          disabled={disabled || n < min}
          aria-pressed={value === n}
          onClick={() => onPick(n)}
          className={cn(
            "flex flex-col items-center rounded-lg border py-3 transition-colors disabled:pointer-events-none disabled:opacity-50",
            value === n ? "border-primary bg-primary/10 ring-1 ring-primary" : "hover:bg-muted",
          )}
        >
          <span className="text-2xl font-bold tabular-nums">{n}</span>
          <span className="text-xs text-muted-foreground">overs</span>
        </button>
      ))}
    </div>
  );
}

export default OverPresets;
