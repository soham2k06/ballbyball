import { cn } from "@/lib/utils";

/** The track of a row of choices where one is always on. Add the number of columns. */
export const segmentsClass = "grid gap-1 rounded-full bg-pad p-1";

/** One choice in the row. */
export const segmentClass = (on: boolean) =>
  cn(
    "flex min-h-10 min-w-0 items-center justify-center rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    on && "bg-card text-foreground shadow-sm",
  );
