import { rivalriesOf, type HistoryFilter } from "@/lib/history";

import { useHistory } from "./use-history";

/** Every batter against every bowler, for the matches the filter covers. */
export function useRivalries(filter: HistoryFilter) {
  const { data, isPending } = useHistory();
  return { rivalries: data && rivalriesOf(data, filter), isLoading: isPending };
}
