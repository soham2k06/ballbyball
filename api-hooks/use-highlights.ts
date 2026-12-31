import { highlightsOf, type HistoryFilter } from "@/lib/history";
import { HIGHLIGHT_MAX, HIGHLIGHT_TOP } from "@/lib/scoring";

import { useHistory } from "./use-history";

/**
 * Match-level records for the records page, with its date / matches filters.
 * `full` gives the long lists for the "view all" sheets.
 */
export function useHighlights({
  full = false,
  enabled = true,
  ...filter
}: HistoryFilter & { full?: boolean; enabled?: boolean }) {
  const { data, isPending } = useHistory();
  return {
    data: enabled && data ? highlightsOf(data, filter, full ? HIGHLIGHT_MAX : HIGHLIGHT_TOP) : undefined,
    isLoading: isPending,
    isPending: isPending || !enabled,
  };
}
