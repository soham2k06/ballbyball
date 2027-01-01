import { createContext, useContext, useMemo } from "react";

import { useHistory } from "@/api-hooks/use-history";
import { CAP_PERIOD_TEXT } from "@/lib/cap-period";
import { currentFilter, filterMatches, recordsOf } from "@/lib/history";
import { capHolders, type Ball, type CapHolders } from "@/lib/scoring";

const NONE: CapHolders = { orange: null, purple: null };
const CapsContext = createContext<CapHolders>(NONE);

/**
 * Orange / purple cap holders over the period the profile's owner chose, or null while they load.
 * Pass `live` inside a match for the holders of the month or year it was played in, with its balls
 * counting as they're scored.
 */
export function useCapHolders(live?: { matchId: string; balls: Ball[] }): CapHolders | null {
  const { data: history } = useHistory();
  const matchId = live?.matchId;
  const balls = live?.balls;
  return useMemo(() => {
    if (!history) return null;
    // A match that isn't in the history yet was only just made.
    const filter = currentFilter(history, history.matches.find((m) => m.id === matchId)?.createdAt);
    return capHolders(recordsOf(history, filter), matchId && balls ? { matchId, balls } : undefined);
  }, [history, matchId, balls]);
}

/**
 * How to word a cap changing hands or a record falling in this match ("this month"), or null to keep
 * quiet: in the first match of a period that would be every few balls, and a match from before the
 * period doesn't count.
 */
export function useCapNews(matchId: string): string | null {
  const { data: history } = useHistory();
  return useMemo(() => {
    if (!history) return null;
    const counted = filterMatches(history, currentFilter(history));
    const isOld = history.matches.some((m) => m.id === matchId) && !counted.some((m) => m.id === matchId);
    const contested = counted.some((m) => m.id !== matchId && m.balls.length > 0);
    return contested && !isOld ? CAP_PERIOD_TEXT[history.capPeriod].best : null;
  }, [history, matchId]);
}

/**
 * Makes the cap holders available to every `CapBadge` below. Pass `caps` when the
 * parent already worked them out (e.g. the scorer, which also announces changes).
 */
export function CapsProvider({
  live,
  caps,
  children,
}: {
  live?: { matchId: string; balls: Ball[] };
  caps?: CapHolders | null;
  children: React.ReactNode;
}) {
  if (caps !== undefined) return <CapsContext.Provider value={caps ?? NONE}>{children}</CapsContext.Provider>;
  return <OwnCaps live={live}>{children}</OwnCaps>;
}

function OwnCaps({ live, children }: { live?: { matchId: string; balls: Ball[] }; children: React.ReactNode }) {
  const caps = useCapHolders(live);
  return <CapsContext.Provider value={caps ?? NONE}>{children}</CapsContext.Provider>;
}

export function useCaps() {
  return useContext(CapsContext);
}
