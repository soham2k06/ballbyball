import { cn } from "@/lib/utils";

type Status = "live" | "finished" | "upcoming";

const STATUS: Record<Status, { label: string; card: string; board: string }> = {
  live: {
    label: "Live",
    card: "bg-red-500/10 text-red-700 dark:text-red-400",
    board: "bg-red-500/25 text-red-200",
  },
  finished: {
    label: "Finished",
    card: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    board: "bg-emerald-500/25 text-emerald-200",
  },
  upcoming: {
    label: "Not started",
    card: "bg-muted text-muted-foreground",
    board: "bg-white/15 text-white",
  },
};

/** Where a match stands. `onBoard` is for the dark score panel. */
function StatusPill({ status, onBoard }: { status: Status; onBoard?: boolean }) {
  const { label, card, board } = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold",
        onBoard ? board : card,
      )}
    >
      {status === "live" && (
        <span aria-hidden className="relative flex size-2">
          <span className="absolute inline-flex size-full rounded-full bg-red-500 opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2 rounded-full bg-red-500" />
        </span>
      )}
      {label}
    </span>
  );
}

export default StatusPill;
