import { useState } from "react";

import { Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { useCaps } from "@/contexts/caps-context";
import { capsOf } from "@/lib/scoring";
import { share } from "@/lib/share";
import { CARD_MAX_BALLS } from "@/lib/scoring/card";
import { cn, round } from "@/lib/utils";
import type { RivalriesResult } from "@/types";

import CapBadge from "@/components/cap-badge";
import PlayerAvatar from "@/components/player-avatar";
import { SplitBar } from "@/components/progress-split";
import { Button } from "@/components/ui/button";

import BallSummary from "../match/scorer/ball-summary";

/** As many balls as fit on one line of a phone. */
const LATEST = 9;

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** One-line summary for sharing, e.g. "Rahul vs Amit: 45 runs off 30 balls (strike rate 150), out twice across 4 matches." */
export function rivalryText(r: RivalriesResult, inMatch?: boolean) {
  const outs = r.wickets === 0 ? "not out yet" : r.wickets === 1 ? "out once" : r.wickets === 2 ? "out twice" : `out ${r.wickets} times`;
  const scope = inMatch ? " in this innings" : r.matches ? ` across ${plural(r.matches, "match", "matches")}` : "";
  return `${r.batsman} vs ${r.bowler}: ${plural(r.runs, "run")} off ${plural(r.balls, "ball")} (strike rate ${round(r.strikeRate, 0)}), ${outs}${scope}.`;
}

function RivalryCard({
  rivalry,
  inMatch,
  shareUrl,
  scope,
}: {
  rivalry: RivalriesResult;
  inMatch?: boolean;
  /** Link that opens this head-to-head; shows a share button when set. */
  shareUrl?: string;
  /** Where the numbers come from, printed on the shared image. */
  scope?: string;
}) {
  const [sharing, setSharing] = useState(false);
  const caps = useCaps();

  async function handleShare() {
    setSharing(true);
    try {
      const title = `${rivalry.batsman} vs ${rivalry.bowler}`;
      const res = await fetch("/api/rivalry-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...rivalry,
          // Same order as on screen: in-match lists run oldest first, all-time ones newest first.
          recentBalls: inMatch ? rivalry.recentBalls.slice(-CARD_MAX_BALLS) : rivalry.recentBalls.slice(0, CARD_MAX_BALLS),
          scope: scope ?? (inMatch ? "In this innings" : "All-time"),
          batsmanCaps: capsOf(caps, rivalry.batsmanId),
          bowlerCaps: capsOf(caps, rivalry.bowlerId),
        }),
      });
      if (!res.ok) throw new Error("Couldn't create the rivalry card");
      const fileName = `${title.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "rivalry"}.png`;
      await share({
        content: "rivalry_card",
        title,
        text: rivalryText(rivalry, inMatch),
        url: shareUrl!,
        file: new File([await res.blob()], fileName, { type: "image/png" }),
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Couldn't share this rivalry");
    } finally {
      setSharing(false);
    }
  }

  const balls = inMatch ? rivalry.recentBalls : rivalry.recentBalls.slice(0, LATEST);
  const facts: [label: string, value: React.ReactNode][] = [
    ["Strike rate", round(rivalry.strikeRate, 0)],
    ["Dots", rivalry.dots],
    ["Boundaries", rivalry.boundaries],
  ];
  if (!inMatch && rivalry.matches) facts.push([rivalry.matches === 1 ? "Match" : "Matches", rivalry.matches]);

  return (
    <article
      aria-label={`${rivalry.batsman} facing ${rivalry.bowler}`}
      className={cn("min-w-0 space-y-3.5 tabular-nums", !inMatch && "bleed surface p-4")}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex shrink-0 -space-x-2.5">
          <PlayerAvatar name={rivalry.batsman} />
          <PlayerAvatar name={rivalry.bowler} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 font-bold">
            <span className="truncate">{rivalry.batsman}</span>
            <CapBadge playerId={rivalry.batsmanId} />
          </p>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <span className="truncate">facing {rivalry.bowler}</span>
            <CapBadge playerId={rivalry.bowlerId} />
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-2xl font-bold leading-tight">
            {rivalry.runs} <span className="text-xs font-normal text-muted-foreground">({rivalry.balls})</span>
          </p>
          {rivalry.wickets > 0 && <p className="text-xs font-bold text-destructive">out {rivalry.wickets}×</p>}
        </div>
        {shareUrl && (
          <Button
            variant="ghost"
            size="icon"
            onClick={handleShare}
            disabled={sharing}
            aria-label={`Share ${rivalry.batsman} vs ${rivalry.bowler}`}
            className="-mr-2.5 shrink-0 text-muted-foreground"
          >
            {sharing ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
          </Button>
        )}
      </div>

      <div className="space-y-1.5">
        <SplitBar left={rivalry.dominance[0]} />
        <p className="flex justify-between text-xs text-muted-foreground">
          <span>Batter on top {rivalry.dominance[0]}%</span>
          <span>Bowler {rivalry.dominance[1]}%</span>
        </p>
      </div>

      <dl className="grid grid-cols-4 gap-2">
        {facts.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col-reverse">
            <dt className="truncate text-xs text-muted-foreground">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {!!balls.length && (
        <div>
          <p className="mb-1.5 text-xs text-muted-foreground">{inMatch ? "Every ball" : "Latest first"}</p>
          <ul className="flex flex-wrap gap-1.5">
            {balls.map((ball, i) => (
              <BallSummary key={i} ball={ball} size="xs" />
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

export default RivalryCard;
