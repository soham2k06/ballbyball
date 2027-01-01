import { playerStatsOf, within, type HistoryFilter } from "@/lib/history";

import { useHistory } from "./use-history";

const NOT_FOUND = new Error("Player not found");

/** Over every match, unless a `filter` says which. */
export function usePlayerStats(id: string | undefined, filter?: HistoryFilter) {
  const { data: history, isPending, isFetching, error } = useHistory({ enabled: !!id });
  const data = (id && history && playerStatsOf(filter ? within(history, filter) : history, id)) || undefined;
  // Someone just added may be missing only until the refresh on its way lands.
  const missing = !!id && !!history && !data;
  return {
    data,
    isLoading: !!id && (isPending || (missing && isFetching)),
    isFetching,
    error: error ?? (missing && !isFetching ? NOT_FOUND : null),
  };
}
