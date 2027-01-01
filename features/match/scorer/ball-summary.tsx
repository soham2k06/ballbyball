import { cva } from "class-variance-authority";

import { ballLabel, ballTone, type Ball } from "@/lib/scoring";
import { cn } from "@/lib/utils";

export type BallView = Pick<Ball, "runs" | "extra" | "wicket">;

export const summaryVariants = cva("flex shrink-0 items-center justify-center text-center tabular-nums", {
  variants: {
    variant: {
      default: "bg-muted",
      dot: "bg-muted text-muted-foreground",
      runs: "bg-muted text-foreground font-semibold",
      extra: "bg-muted text-muted-foreground font-medium",
      four: "bg-emerald-500 text-emerald-50 dark:bg-emerald-600 font-extrabold",
      six: "bg-amber-400 text-amber-950 dark:bg-amber-600 dark:text-amber-50 font-extrabold",
      wicket: "bg-destructive text-destructive-foreground font-extrabold",
    },
    size: {
      xs: "size-6 min-w-6 text-[11px]",
      sm: "h-8 min-w-8 px-1 text-xs",
      default: "h-9 min-w-9 px-1.5 text-sm",
    },
    radius: {
      full: "rounded-full",
      sm: "rounded-sm",
    },
  },
  defaultVariants: { variant: "default", radius: "full", size: "default" },
});

const BOARD_TONES: Record<ReturnType<typeof ballTone>, string> = {
  dot: "bg-white/10",
  runs: "bg-white/20 text-white",
  extra: "bg-white/20 text-white",
  four: "bg-emerald-600 text-white dark:bg-emerald-600",
  six: "bg-amber-600 text-white dark:bg-amber-600",
  wicket: "bg-red-600 text-white",
};

/** One ball bubble. Renders an empty placeholder when `ball` is undefined. */
function BallSummary({
  ball,
  size = "default",
  radius = "full",
  onBoard,
}: {
  ball?: BallView;
  /** On the dark score board, which looks the same in both themes. */
  onBoard?: boolean;
  size?: "xs" | "sm" | "default";
  radius?: "full" | "sm";
}) {
  if (!ball)
    return (
      <li
        aria-hidden
        className={cn(summaryVariants({ size, radius }), "border border-dashed border-muted-foreground/30", onBoard && "border-white/30 bg-transparent")}
      />
    );
  const variant = ballTone(ball);
  return (
    <li className={cn(summaryVariants({ variant, size, radius }), onBoard && BOARD_TONES[variant])}>
      {variant === "dot" ? (
        <span
          className={cn("rounded-full bg-muted-foreground", onBoard && "bg-board-muted", {
            "size-1.5": size === "xs",
            "size-2": size === "sm",
            "size-2.5": size === "default",
          })}
        />
      ) : (
        ballLabel(ball)
      )}
    </li>
  );
}

export default BallSummary;
