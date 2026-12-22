import { Info } from "lucide-react";

import { ECONOMY_BANDS, MVP_POINTS as P, STRIKE_RATE_BANDS, cn } from "@/lib/utils";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const signed = (n: number) => (n > 0 ? `+${n}` : n === 0 ? "0" : `−${Math.abs(n)}`);

type Line = [label: string, points: number];

/**
 * Explains how MVP points are counted. `match` is one game (player of the match);
 * `career` is the MVP table, which adds POTM awards but has no per-innings duck or
 * wicket-haul bonuses, since it sums a whole career.
 */
function PointsGuide({ scope, className }: { scope: "match" | "career"; className?: string }) {
  const match = scope === "match";
  const groups: { title: string; lines: Line[] }[] = [
    {
      title: "Batting",
      lines: [
        ["Per run", P.run],
        ["Per four (bonus)", P.four],
        ["Per six (bonus)", P.six],
        ["30 to 49 runs", P.thirty],
        ["50 to 99 runs", P.fifty],
        ["100+ runs", P.century],
        ...(match ? ([["Out for a duck", P.duck]] as Line[]) : []),
      ],
    },
    {
      title: "Bowling",
      lines: [
        ["Per wicket", P.wicket],
        ...(match
          ? ([
              ["2 wickets (bonus)", P.twoWickets],
              ["3+ wickets (bonus)", P.threeWickets],
            ] as Line[])
          : []),
        ["Per maiden", P.maiden],
      ],
    },
    {
      title: "Fielding",
      lines: [
        ["Per catch", P.catch],
        ["Per stumping", P.stumping],
        ["Per run out", P.runOut],
      ],
    },
    {
      title: match ? "Result" : "Results",
      lines: [
        [match ? "On the winning side" : "Per match won", P.win],
        ...(match ? [] : ([["Per player of the match award", P.potm]] as Line[])),
      ],
    },
  ];

  return (
    <Dialog>
      <DialogTrigger
        aria-label="How points are counted"
        className={cn(
          "-m-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Info className="size-4" />
      </DialogTrigger>
      <DialogContent className="max-w-md text-sm">
        <DialogHeader>
          <DialogTitle>How points are counted</DialogTitle>
          <DialogDescription>
            {match
              ? "The player with the most points in the match is player of the match."
              : "Points add up over every match counted here."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {groups.map((g) => (
            <Group key={g.title} title={g.title} lines={g.lines} />
          ))}
          <Group title="Strike rate, per 6 balls faced" lines={STRIKE_RATE_BANDS.map((b) => [b.label, b.points])} />
          <Group title="Economy, per over bowled" lines={ECONOMY_BANDS.map((b) => [b.label, b.points])} />
          <p className="text-xs text-muted-foreground">
            Strike rate and economy points scale with balls: a strike rate over 200 across 12 balls is worth{" "}
            {STRIKE_RATE_BANDS[0].points * 2}.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Group({ title, lines }: { title: string; lines: Line[] }) {
  return (
    <section>
      <h3 className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <dl className="space-y-0.5">
        {lines.map(([label, points]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt>{label}</dt>
            <dd
              className={cn(
                "font-medium tabular-nums",
                points > 0 && "text-emerald-600 dark:text-emerald-400",
                points < 0 && "text-red-600 dark:text-red-400",
                points === 0 && "text-muted-foreground",
              )}
            >
              {signed(points)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default PointsGuide;
