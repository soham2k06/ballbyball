import { useState } from "react";

import { Info } from "lucide-react";

import { useMediaQuery } from "@/lib/hooks/use-media-query";
import {
  ECONOMY_BANDS,
  MVP_POINTS as P,
  STRIKE_RATE_BANDS,
  cn,
} from "@/lib/utils";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

type Scope = "match" | "career";
type Line = [label: string, points: number];

const TITLE = "How points are counted";

function Points({ value }: { value: number }) {
  return (
    <dd
      className={cn(
        "shrink-0 font-semibold tabular-nums",
        value > 0 && "text-emerald-600 dark:text-emerald-400",
        value < 0 && "text-red-600 dark:text-red-400",
        value === 0 && "text-muted-foreground",
      )}
    >
      {value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : 0}
    </dd>
  );
}

function Group({
  title,
  subtitle,
  lines,
  columns = 2,
}: {
  title: string;
  subtitle?: string;
  lines: Line[];
  columns?: 1 | 2;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border bg-card">
      <h3 className="bg-muted/40 px-3 py-2 text-sm font-semibold">
        {title}
        {subtitle && (
          <span className="block text-xs font-normal text-muted-foreground">
            {subtitle}
          </span>
        )}
      </h3>
      {/* The gaps show the border colour, which draws the lines between cells. */}
      <dl
        className={cn(
          "grid gap-px border-t bg-border",
          columns === 2 && "grid-cols-2",
        )}
      >
        {lines.map(([label, points]) => (
          <div
            key={label}
            className={cn(
              "flex items-center justify-between gap-2 bg-card px-3 py-2",
              columns === 2 && "last:odd:col-span-2",
            )}
          >
            <dt className="min-w-0">{label}</dt>
            <Points value={points} />
          </div>
        ))}
      </dl>
    </section>
  );
}

function Guide({ scope }: { scope: Scope }) {
  const match = scope === "match";
  const only = (lines: Line[], when: boolean) => (when ? lines : []);
  return (
    <div className="space-y-3 text-sm">
      <Group
        title="Batting"
        lines={[
          ["Each run", P.run],
          ["Each four", P.four],
          ["Each six", P.six],
          ["30 to 49 runs", P.thirty],
          ["50 to 99 runs", P.fifty],
          ["100+ runs", P.century],
          ...only([["Out for a duck", P.duck]], match),
        ]}
      />
      <Group
        title="Bowling"
        lines={[
          ["Each wicket", P.wicket],
          ["Each maiden", P.maiden],
          ...only(
            [
              ["2 wickets", P.twoWickets],
              ["3+ wickets", P.threeWickets],
            ],
            match,
          ),
        ]}
      />
      <Group
        title="Fielding and result"
        lines={[
          ["Each catch", P.catch],
          ["Each run out", P.runOut],
          ["Each stumping", P.stumping],
          [match ? "Winning side" : "Each win", P.win],
          ...only([["Each player of the match award", P.potm]], !match),
        ]}
      />
      <div className="grid grid-cols-2 items-start gap-3">
        <Group
          title="Strike rate"
          subtitle="Per 6 balls faced"
          columns={1}
          lines={STRIKE_RATE_BANDS.map((b) => [b.label, b.points])}
        />
        <Group
          title="Economy"
          subtitle="Per over bowled"
          columns={1}
          lines={ECONOMY_BANDS.map((b) => [b.label, b.points])}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Fours, sixes and milestones are on top of the runs themselves. A strike
        rate over 200 across 12 balls is worth {STRIKE_RATE_BANDS[0].points * 2}
        .
      </p>
    </div>
  );
}

/**
 * Explains how MVP points are counted. `match` is one game (player of the match);
 * `career` is the MVP table, which adds POTM awards but has no per-innings duck or
 * wicket-haul bonuses, since it sums a whole career. A drawer on phones, a dialog
 * on desktop.
 */
function PointsGuide({
  scope,
  className,
}: {
  scope: Scope;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width: 640px)");
  const about =
    scope === "match"
      ? "Most points in the match is player of the match."
      : "Points add up over every match counted here.";

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={TITLE}
        onClick={() => setOpen(true)}
        className={cn(
          "-m-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <Info className="size-4" />
      </button>
      {isMobile ? (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[92dvh]">
            <DrawerHeader className="px-4 py-3 text-left">
              <DrawerTitle>{TITLE}</DrawerTitle>
              <DrawerDescription>{about}</DrawerDescription>
            </DrawerHeader>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              <Guide scope={scope} />
            </div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{TITLE}</DialogTitle>
              <DialogDescription>{about}</DialogDescription>
            </DialogHeader>
            <Guide scope={scope} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

export default PointsGuide;
