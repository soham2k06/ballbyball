import { playerStatsOf } from "@/lib/history";

import { useHistory } from "./use-history";

const NOT_FOUND = new Error("Player not found");

export function usePlayerStats(id: string | undefined) {
  const { data: history, isPending, isFetching, error } = useHistory({ enabled: !!id });
  const data = (id && history && playerStatsOf(history, id)) || undefined;
  // Someone just added may be missing only until the refresh on its way lands.
  const missing = !!id && !!history && !data;
  return {
    data,
    isLoading: !!id && (isPending || (missing && isFetching)),
    isFetching,
    error: error ?? (missing && !isFetching ? NOT_FOUND : null),
  };
}
