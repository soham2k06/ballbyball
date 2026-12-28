import type { battingDetail } from "@/lib/scoring";
import { cn } from "@/lib/utils";

type Detail = ReturnType<typeof battingDetail>;

const SHOTS = [
  { key: "ones", label: "1s", runs: 1, tone: "bg-primary/40" },
  { key: "twos", label: "2s", runs: 2, tone: "bg-primary/70" },
  { key: "threes", label: "3s", runs: 3, tone: "bg-primary" },
  { key: "fours", label: "4s", runs: 4, tone: "bg-emerald-500" },
  {
    key: "sixes",
    label: "6s",
    runs: 6,
    tone: "bg-amber-500 dark:bg-amber-600",
  },
] as const;

/** Share of a batter's runs that came in 1s, 2s, 3s, 4s and 6s. */
export function ShotBar({
  detail: d,
  className,
}: {
  detail: Detail;
  className?: string;
}) {
  if (!d.runs) return null;
  return (
    <div
      aria-hidden
      className={cn(
        "flex h-1.5 gap-0.5 overflow-hidden rounded-full",
        className,
      )}
    >
      {SHOTS.filter((s) => d[s.key] > 0).map((s) => (
        <div
          key={s.key}
          className={s.tone}
          style={{ flexGrow: d[s.key] * s.runs }}
        />
      ))}
    </div>
  );
}

/** How many of each they hit; also names the colours of `ShotBar`. */
export function ShotKey({
  detail: d,
  className,
}: {
  detail: Detail;
  className?: string;
}) {
  return (
    <span className={cn("flex flex-wrap gap-x-3 gap-y-1", className)}>
      {SHOTS.filter((s) => d[s.key] > 0).map((s) => (
        <span key={s.key} className="flex items-center gap-1">
          <span aria-hidden className={cn("size-2 rounded-full", s.tone)} />
          {s.label}{" "}
          <span className="font-semibold tabular-nums text-foreground">
            {d[s.key]}
          </span>
        </span>
      ))}
    </span>
  );
}
