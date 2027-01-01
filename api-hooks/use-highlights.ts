import { highlightsOf, type HistoryFilter } from "@/lib/history";
import { HIGHLIGHT_MAX } from "@/lib/scoring";

import { useHistory } from "./use-history";

/** Match-level records for the matches the filter covers, each list as long as it goes. */
export function useHighlights(filter: HistoryFilter) {
  const { data, isPending } = useHistory();
  return { data: data && highlightsOf(data, filter, HIGHLIGHT_MAX), isLoading: isPending };
}
