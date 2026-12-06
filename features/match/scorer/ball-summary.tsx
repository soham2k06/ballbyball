import { cva } from "class-variance-authority";

import { ballLabel, isRetirement, type Ball } from "@/lib/scoring";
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

function variantOf(ball: BallView) {
  if (ball.wicket && !isRetirement(ball)) return "wicket";
  if (isRetirement(ball)) return "extra";
  if (ball.runs === 4) return "four";
  if (ball.runs === 6) return "six";
  if (ball.extra) return "extra";
  return ball.runs === 0 ? "dot" : "runs";
}

/** One ball bubble. Renders an empty placeholder when `ball` is undefined. */
function BallSummary({
  ball,
  size = "default",
  radius = "full",
}: {
  ball?: BallView;
  size?: "xs" | "sm" | "default";
  radius?: "full" | "sm";
}) {
  if (!ball)
    return (
      <li
        aria-hidden
        className={cn(summaryVariants({ size, radius }), "border border-dashed border-muted-foreground/30")}
      />
    );
  const variant = variantOf(ball);
  return (
    <li className={summaryVariants({ variant, size, radius })}>
      {variant === "dot" ? (
        <span
          className={cn("rounded-full bg-muted-foreground", {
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
