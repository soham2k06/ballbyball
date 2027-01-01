import { cn } from "@/lib/utils";

/** Shared look of every key on the scoring pad. Shorter on short phones, so the batters stay in view above it. */
export const keyClass =
  "h-[72px] w-full flex-col gap-0 rounded-2xl px-1 shadow-none transition-transform active:scale-[0.97] [@media(max-height:700px)]:h-[58px]";

/** The page-wide bar the pad sits in: at the bottom of the screen while the page scrolls behind it. */
export const padBarClass =
  "sticky bottom-0 z-10 mt-auto border-t bg-page px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2.5";

/** Colours for boundary runs. */
export const runButtonClass = (runs: number) =>
  cn({
    "bg-emerald-600 text-white hover:bg-emerald-600/90": runs === 4,
    "bg-amber-600 text-white hover:bg-amber-600/90": runs === 6,
  });
