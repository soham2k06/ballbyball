import { Link } from "@tanstack/react-router";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { cn } from "@/lib/utils";

import { Skeleton } from "@/components/ui/skeleton";

import { Blank } from "./stat-blocks";

export interface MatchBar {
  /** Unique: a player on both teams has two bars for one match. */
  key: string;
  /** Opens this match; left out for bars that cover many. */
  matchId?: string;
  value: number;
  /** Shown above the bar, e.g. "33*". */
  label: string;
  /** Read out and shown on hover. */
  detail: string;
  /** Named under the bar. */
  tick?: string;
}

const HEIGHT = 112;

const dateFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});

export const shortDate = (d: Date | string) => dateFmt.format(new Date(d));

const COLUMN = "flex h-full flex-col items-center justify-end rounded-md";

function Bar({ label, height }: { label: string; height: number }) {
  return (
    <>
      <span
        aria-hidden
        className="relative rounded bg-card px-0.5 text-xs font-semibold tabular-nums leading-5"
      >
        {label}
      </span>
      {/* A sliver for nought, so it still reads as played. */}
      <span
        className="w-full max-w-6 rounded-t bg-primary"
        style={{ height: Math.max(2, height) }}
      />
    </>
  );
}

/** The same box as `MatchBars`, before there's anything to draw. */
export function MatchBarsSkeleton({ ticks }: { ticks?: boolean }) {
  return (
    <div className="px-3 pb-3 pt-4">
      <div className="border-b">
        <div
          className="flex items-end justify-around gap-0.5"
          style={{ height: HEIGHT + 20 }}
        >
          {[30, 60, 45, 90, 55, 75, 40].map((h) => (
            <Skeleton
              key={h}
              className="w-full max-w-6 rounded-b-none"
              style={{ height: h }}
            />
          ))}
        </div>
      </div>
      {ticks && (
        <div className="mt-1 text-center text-[11px]">
          <Blank>Mar</Blank>
        </div>
      )}
      <div className="mt-2 text-xs">
        <Blank>Oldest to latest</Blank>
      </div>
    </div>
  );
}

/** One bar per match (or month), oldest first, against an average. */
function MatchBars({
  bars,
  average,
  caption = "Oldest to latest, tap to open",
}: {
  bars: MatchBar[];
  caption?: string;
  average?: { value: number; label: string } | null;
}) {
  const userRef = useUserRef();
  const top = Math.max(1, average?.value ?? 0, ...bars.map((b) => b.value));
  const px = (n: number) => (n / top) * HEIGHT;
  return (
    <div className="px-3 pb-3 pt-4">
      <div className="relative border-b">
        {average && average.value > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-muted-foreground/60"
            style={{ bottom: px(average.value) }}
          />
        )}
        <ol
          className="flex justify-around gap-0.5"
          style={{ height: HEIGHT + 20 }}
        >
          {bars.map((b) => (
            <li key={b.key} className="h-full min-w-0 max-w-16 flex-1">
              {b.matchId ? (
                <Link
                  to="/match/$matchId"
                  params={{ matchId: b.matchId }}
                  search={{ user: userRef ?? undefined }}
                  title={b.detail}
                  aria-label={b.detail}
                  className={cn(
                    COLUMN,
                    "hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  )}
                >
                  <Bar label={b.label} height={px(b.value)} />
                </Link>
              ) : (
                <div title={b.detail} className={COLUMN}>
                  <span className="sr-only">{b.detail}</span>
                  <Bar label={b.label} height={px(b.value)} />
                </div>
              )}
            </li>
          ))}
        </ol>
      </div>
      {bars.some((b) => b.tick) && (
        <div aria-hidden className="mt-1 flex justify-around gap-0.5">
          {bars.map((b) => (
            <span
              key={b.key}
              className="min-w-0 max-w-16 flex-1 truncate text-center text-[11px] text-muted-foreground"
            >
              {b.tick}
            </span>
          ))}
        </div>
      )}
      <div className="mt-2 flex justify-between gap-3 text-xs text-muted-foreground">
        <span>{caption}</span>
        {average && (
          <span className="flex shrink-0 items-center gap-1.5">
            <span
              aria-hidden
              className="w-4 border-t-[1.5px] border-dashed border-muted-foreground"
            />
            {average.label}
          </span>
        )}
      </div>
    </div>
  );
}

export default MatchBars;
