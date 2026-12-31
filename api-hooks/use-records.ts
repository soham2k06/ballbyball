import { recordsOf, type HistoryFilter } from "@/lib/history";

import { useHistory } from "./use-history";

/** Everyone's career balls and totals, for the matches the filter covers. */
export function useRecords(filter: HistoryFilter) {
  const { data, isPending, isFetching, error } = useHistory();
  return {
    records: data && recordsOf(data, filter),
    isLoading: isPending,
    isFetching,
    error,
  };
}
