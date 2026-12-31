import { cn } from "@/lib/utils";

const TONES = {
  "4": "bg-emerald-500 text-white dark:bg-emerald-600",
  "6": "bg-amber-400 text-amber-950 dark:bg-amber-500",
  W: "bg-red-500 text-white",
} as const;

/** One ball as the scorer draws it: green four, amber six, red wicket. */
function BallDot({ ball, className }: { ball: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold tabular-nums",
        TONES[ball as keyof typeof TONES] ??
          "bg-secondary text-secondary-foreground",
        className,
      )}
    >
      {ball}
    </span>
  );
}

export default BallDot;
