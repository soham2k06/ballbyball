import { Fragment, useMemo, useState } from "react";

import { Handshake, Star, Target } from "lucide-react";

import { useHistory } from "@/api-hooks/use-history";
import { CAP_PERIOD_TEXT } from "@/lib/cap-period";
import { bestsAtTheTime } from "@/lib/history";
import { matchMilestones, type MatchState } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import CapBadge from "@/components/cap-badge";
import { Button } from "@/components/ui/button";

import { PlayerName } from "@/features/players/profile/player-profile";

import SectionCard from "./section-card";

/** Shown before "Show all", so a big match doesn't push everything else down. */
const TOP = 4;

const KIND = {
  batting: {
    icon: Star,
    tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
  },
  bowling: {
    icon: Target,
    tone: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
  },
  partnership: { icon: Handshake, tone: "bg-primary/15 text-primary" },
} as const;

/** Fifties, hauls, hat-tricks, big stands and personal bests. Hidden when there are none. */
function Milestones({
  matchId,
  state,
  nameOf,
}: {
  matchId: string;
  state: MatchState;
  nameOf: (id: string) => string;
}) {
  const [showAll, setShowAll] = useState(false);
  const { data: history } = useHistory();
  const milestones = useMemo(
    () =>
      history
        ? matchMilestones(state.innings, bestsAtTheTime(history, matchId), CAP_PERIOD_TEXT[history.capPeriod].then)
        : matchMilestones(state.innings, null),
    [state.innings, history, matchId],
  );
  if (!milestones.length) return null;

  return (
    <SectionCard title="Milestones">
      <ul className="divide-y">
        {(showAll ? milestones : milestones.slice(0, TOP)).map((m) => {
          const { icon: Icon, tone } = KIND[m.kind];
          return (
            <li key={m.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
              <span aria-hidden className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.playerIds.map((id, i) => (
                    <Fragment key={id}>
                      {i > 0 && " & "}
                      <PlayerName id={id} name={nameOf(id)} />
                    </Fragment>
                  ))}
                  {m.playerIds.length === 1 && <CapBadge playerId={m.playerIds[0]} className="ml-1" />}
                </p>
                <p className="text-xs text-muted-foreground">{m.labels.join(" · ")}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">{m.value}</span>
            </li>
          );
        })}
      </ul>
      {milestones.length > TOP && (
        <Button
          variant="ghost"
          className="h-11 w-full rounded-none border-t text-primary"
          aria-expanded={showAll}
          onClick={() => setShowAll((v) => !v)}
        >
          {showAll ? "Show less" : `Show all ${milestones.length}`}
        </Button>
      )}
    </SectionCard>
  );
}

export default Milestones;
