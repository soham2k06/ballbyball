import { cva } from "class-variance-authority";

import { ballLabel, isRetirement, type Ball } from "@/lib/scoring";
import { cn } from "@/lib/utils";

export type BallView = Pick<Ball, "runs" | "extra" | "wicket">;

export const summaryVariants = cva("text-center flex justify-center items-center", {
  variants: {
    variant: {
      default: "bg-muted",
      dot: "bg-muted text-muted-foreground flex justify-center items-center",
      runs: "bg-muted text-foreground",
      extra: "bg-muted text-muted-foreground",
      four: "bg-emerald-500 text-emerald-50 dark:bg-emerald-600 font-extrabold",
      six: "bg-amber-400 text-amber-950 dark:bg-amber-600 dark:text-amber-50 font-extrabold",
      wicket: "bg-destructive text-destructive-foreground font-extrabold",
    },
    size: {
      xs: "size-6 min-w-6 text-[11px]",
      sm: "h-8 min-w-8 text-sm",
      default: "h-10 min-w-10 max-sm:min-w-8 max-sm:h-8",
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
  if (!ball) return <li className={summaryVariants({ size, radius })} />;
  const variant = variantOf(ball);
  return (
    <li className={summaryVariants({ variant, size, radius })}>
      {variant === "dot" ? (
        <span
          className={cn("rounded-full bg-muted-foreground", {
            "size-2": size === "xs",
            "size-3": size === "sm",
            "size-4 max-sm:size-3": size === "default",
          })}
        />
      ) : (
        ballLabel(ball)
      )}
    </li>
  );
}

export default BallSummary;
