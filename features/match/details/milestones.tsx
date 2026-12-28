import { Fragment, useMemo, useState } from "react";

import { Handshake, Star, Target } from "lucide-react";

import { useRecords } from "@/api-hooks/use-records";
import {
  allTimeBests,
  matchMilestones,
  recordsBefore,
  type MatchState,
} from "@/lib/scoring";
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
  const { records } = useRecords({ matches: "all", date: null });
  const bests = useMemo(
    () => (records ? allTimeBests(recordsBefore(records, matchId)) : null),
    [records, matchId],
  );
  const milestones = useMemo(
    () => matchMilestones(state.innings, bests),
    [state.innings, bests],
  );
  if (!milestones.length) return null;

  return (
    <SectionCard title="Milestones">
      <ul className="divide-y">
        {(showAll ? milestones : milestones.slice(0, TOP)).map((m) => {
          const { icon: Icon, tone } = KIND[m.kind];
          return (
            <li
              key={m.id}
              className="relative flex items-center gap-3 px-3 py-2.5"
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-full",
                  tone,
                )}
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.playerIds.map((id, i) => (
                    <Fragment key={id}>
                      {i > 0 && " & "}
                      {/* A stand has two names, so each is its own target. */}
                      <PlayerName
                        id={id}
                        name={nameOf(id)}
                        fill={m.playerIds.length === 1}
                      />
                    </Fragment>
                  ))}
                  {m.playerIds.length === 1 && (
                    <CapBadge playerId={m.playerIds[0]} className="ml-1" />
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {m.labels.join(" · ")}
                </p>
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {m.value}
              </span>
            </li>
          );
        })}
      </ul>
      {milestones.length > TOP && (
        <div className="border-t p-1">
          <Button
            variant="ghost"
            className="h-10 w-full"
            aria-expanded={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll ? "Show less" : `Show all ${milestones.length}`}
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

export default Milestones;
