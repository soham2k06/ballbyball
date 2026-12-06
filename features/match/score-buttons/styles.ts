import { cn } from "@/lib/utils";

/** Shared look of every key on the scoring pad. */
export const keyClass =
  "h-16 w-full rounded-xl text-xl font-semibold shadow-none transition-transform active:scale-[0.97]";

/** The wide 4 and 6 keys. */
export const boundaryKeyClass = "col-span-2 h-20";

/** Colours for boundary runs, used on the pad and in the run pickers. */
export const runButtonClass = (runs: number) =>
  cn({
    "bg-emerald-500 text-white hover:bg-emerald-500/90 dark:bg-emerald-600 dark:hover:bg-emerald-600/90": runs === 4,
    "bg-amber-400 text-amber-950 hover:bg-amber-400/90 dark:bg-amber-500 dark:hover:bg-amber-500/90": runs === 6,
  });
