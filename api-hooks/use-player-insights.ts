import { useQuery } from "@tanstack/react-query";

import { getPlayerInsights } from "@/services/get-player-insights";

import { useUserRef } from "@/lib/hooks/use-user-ref";

/** Partners, phases, and batting first against chasing. */
export function usePlayerInsights(id: string) {
  const userRef = useUserRef();
  return useQuery({
    queryKey: ["playerInsights", id, userRef],
    queryFn: () => getPlayerInsights(id, userRef),
  });
}
