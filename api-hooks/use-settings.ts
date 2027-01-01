import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { track } from "@/lib/analytics";
import { useAppSession } from "@/lib/auth/use-session";
import { queryKeys } from "@/lib/query-keys";
import type { Settings } from "@/lib/validation/settings";

/** The signed-in user's own settings. */
export function useSettings() {
  const session = useAppSession();
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: async () => (await axios.get<Settings>("/api/settings")).data,
    enabled: !!session,
    staleTime: 5 * 60_000,
  });
}

export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (settings: Settings) => (await axios.patch<Settings>("/api/settings", settings)).data,
    onSuccess: (saved) => {
      track("cap_period_changed", { period: saved.capPeriod });
      qc.setQueryData(queryKeys.settings, saved);
      // The caps and records take it from there.
      return qc.invalidateQueries({ queryKey: ["history"] });
    },
  });
}
