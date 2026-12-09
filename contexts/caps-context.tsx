import { createContext, useContext, useMemo } from "react";

import { useRecords } from "@/api-hooks/use-records";
import { capHolders, type Ball, type CapHolders } from "@/lib/scoring";

const NONE: CapHolders = { orange: null, purple: null };
const CapsContext = createContext<CapHolders>(NONE);

/**
 * Orange / purple cap holders from the user's all-time records, or null while they load.
 * Pass `live` inside a match so its balls count as they're scored.
 */
export function useCapHolders(live?: { matchId: string; balls: Ball[] }): CapHolders | null {
  const { records } = useRecords({ matches: "all", date: null });
  const matchId = live?.matchId;
  const balls = live?.balls;
  return useMemo(
    () => (records ? capHolders(records, matchId && balls ? { matchId, balls } : undefined) : null),
    [records, matchId, balls],
  );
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
