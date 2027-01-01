import { playerMatchesOf, within, type HistoryFilter } from "@/lib/history";

import { useHistory } from "./use-history";

/** Over every match, unless a `filter` says which. */
export function usePlayerMatches(id: string | undefined, filter?: HistoryFilter) {
  const { data, isPending, isFetching, error } = useHistory({ enabled: !!id });
  return {
    data: id && data ? playerMatchesOf(filter ? within(data, filter) : data, id) : undefined,
    isLoading: !!id && isPending,
    isFetching,
    error,
  };
}
