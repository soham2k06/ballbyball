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
import ProgressSplit from "@/components/progress-split";

import BallSummary from "../match/scorer/ball-summary";

function Figure({ label, value, accent }: { label: string; value: React.ReactNode; accent?: boolean }) {
  return (
    <div className="min-w-0 text-center">
      <p className={cn("text-lg font-bold tabular-nums leading-tight", accent && "text-destructive")}>
        {value}
      </p>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** One-line summary for sharing, e.g. "Rahul vs Amit: 45 runs off 30 balls (strike rate 150), out twice across 4 matches." */
export function rivalryText(r: RivalriesResult, inMatch?: boolean) {
  const outs = r.wickets === 0 ? "not out yet" : r.wickets === 1 ? "out once" : r.wickets === 2 ? "out twice" : `out ${r.wickets} times`;
  const scope = inMatch ? " in this innings" : r.matches ? ` across ${plural(r.matches, "match", "matches")}` : "";
  return `${r.batsman} vs ${r.bowler}: ${plural(r.runs, "run")} off ${plural(r.balls, "ball")} (strike rate ${round(r.strikeRate, 0)}), ${outs}${scope}.`;
}

function RivalryCard({
  rivalry,
  player,
  inMatch,
  shareUrl,
  scope,
}: {
  rivalry: RivalriesResult;
  player: string | null;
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

  const dim = (id: string) => !!player && player !== id;
  const Root = inMatch ? "div" : "li";
  return (
    <Root className={cn("min-w-0", !inMatch && "rounded-xl border bg-card p-3 shadow-sm")}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">Batter</p>
          <p className={cn("flex items-center gap-1 font-semibold", dim(rivalry.batsmanId) && "font-normal text-muted-foreground")}>
            <span className="truncate">{rivalry.batsman}</span>
            <CapBadge playerId={rivalry.batsmanId} />
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
          VS
        </span>
        <div className="min-w-0 flex-1 text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            Bowler
          </p>
          <p className={cn("flex items-center justify-end gap-1 font-semibold", dim(rivalry.bowlerId) && "font-normal text-muted-foreground")}>
            <CapBadge playerId={rivalry.bowlerId} />
            <span className="truncate">{rivalry.bowler}</span>
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-1 rounded-lg bg-muted/50 py-2">
        <Figure label="Runs" value={rivalry.runs} />
        <Figure label="Balls" value={rivalry.balls} />
        <Figure label="Strike rate" value={round(rivalry.strikeRate, 0)} />
        <Figure label={rivalry.wickets === 1 ? "Out" : "Outs"} value={rivalry.wickets} accent={rivalry.wickets > 0} />
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          {rivalry.boundaries} boundar{rivalry.boundaries === 1 ? "y" : "ies"} · {rivalry.dots} dot
          {rivalry.dots === 1 ? "" : "s"}
        </span>
        <span className="flex items-center gap-2">
          {!inMatch && !!rivalry.matches && (
            <span>
              {rivalry.matches} match{rivalry.matches === 1 ? "" : "es"}
            </span>
          )}
          {shareUrl && (
            <button
              type="button"
              onClick={handleShare}
              disabled={sharing}
              aria-label={`Share ${rivalry.batsman} vs ${rivalry.bowler}`}
              className="-m-1.5 rounded-full p-1.5 hover:bg-muted hover:text-foreground"
            >
              {sharing ? <Loader2 className="size-3.5 animate-spin" /> : <Share2 className="size-3.5" />}
            </button>
          )}
        </span>
      </div>

      <div className="mt-3">
        <ProgressSplit points={rivalry.dominance} title="On top" />
      </div>

      {!!rivalry.recentBalls.length && (
        <div className="mt-3">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {inMatch ? "Balls" : "Recent balls"}
          </p>
          <ul className={cn("flex gap-1.5 pb-1", inMatch ? "flex-wrap" : "overflow-x-auto")}>
            {rivalry.recentBalls.map((ball, i) => (
              <BallSummary key={i} ball={ball} size="xs" />
            ))}
          </ul>
        </div>
      )}
    </Root>
  );
}

export default RivalryCard;
