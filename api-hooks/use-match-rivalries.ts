import { useMemo } from "react";

import { pairsBefore } from "@/lib/history";
import type { PairHistory } from "@/lib/scoring";
import type { MatchExtended } from "@/types";

import { useHistory } from "./use-history";

/**
 * Head-to-heads (from the other matches that count) for everyone in this match, against
 * every bowler they've faced. Undefined until loaded, if it fails, or when not `enabled`.
 */
export function useMatchRivalries(match: MatchExtended, enabled: boolean): PairHistory[] | undefined {
  const playerIds = useMemo(() => match.teams.flatMap((t) => t.playerIds), [match.teams]);
  const { data } = useHistory({ enabled });
  return enabled && data ? pairsBefore(data, match.id, playerIds) : undefined;
}
