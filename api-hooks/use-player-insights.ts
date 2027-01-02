import { playerInsightsOf, within, type HistoryFilter } from "@/lib/history";

import { useHistory } from "./use-history";

/** Partners, phases, and batting first against chasing. Over every match, unless a `filter` says which. */
export function usePlayerInsights(id: string, filter?: HistoryFilter) {
  const { data } = useHistory();
  return { data: data && playerInsightsOf(filter ? within(data, filter) : data, id) };
}
