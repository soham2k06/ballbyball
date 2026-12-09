
import { useQuery } from "@tanstack/react-query";

import { getPlayerStats } from "@/services/get-player-stats";

import { useUserRef } from "@/lib/hooks/use-user-ref";

export function usePlayerStats(id: string | undefined) {
  const userRef = useUserRef();

  const { data, isLoading, isFetching, error } = useQuery({
    queryKey: ["playerStats", id, userRef],
    queryFn: () => getPlayerStats(id, userRef),
    enabled: !!id,
  });

  return {
    data,
    isLoading,
    isFetching,
    error,
  };
}
