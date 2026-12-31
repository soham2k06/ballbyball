import { playerInsightsOf } from "@/lib/history";

import { useHistory } from "./use-history";

/** Partners, phases, and batting first against chasing. */
export function usePlayerInsights(id: string) {
  const { data } = useHistory();
  return { data: data && playerInsightsOf(data, id) };
}
