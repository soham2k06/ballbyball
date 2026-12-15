import { useMemo } from "react";

import { useQuery } from "@tanstack/react-query";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import type { PairHistory } from "@/lib/scoring";
import { axiosInstance } from "@/services/axios-instance";
import type { MatchExtended } from "@/types";

/**
 * All-time head-to-heads (from other matches) for everyone in this match, against
 * every bowler they've faced. One small, aggregated request per match, shared by
 * every caller through the query cache. Undefined until loaded or if it fails.
 */
export function useMatchRivalries(match: MatchExtended, enabled: boolean) {
  const userRef = useUserRef();
  const playerIds = useMemo(() => match.teams.flatMap((t) => t.players.map((p) => p.id)), [match.teams]);
  const { data } = useQuery({
    queryKey: ["matchRivalries", match.id, playerIds],
    queryFn: async () =>
      (
        await axiosInstance.get<PairHistory[]>(`matches/${match.id}/rivalries`, {
          params: { batsmen: playerIds.join(","), user: userRef ?? undefined },
        })
      ).data,
    enabled: enabled && playerIds.length > 0,
    staleTime: Infinity,
    retry: 1,
  });
  return data;
}
