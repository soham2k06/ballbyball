import { useQuery } from "@tanstack/react-query";

import { getHighlights } from "@/services/get-highlights";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { HIGHLIGHT_MAX } from "@/lib/scoring";

/**
 * Match-level records for the records page, with its date / matches filters.
 * `full` loads the long lists for the "view all" sheets, only once one is opened.
 */
export function useHighlights({
  matches,
  date,
  full = false,
  enabled = true,
}: {
  matches: string | null;
  date: string | null;
  full?: boolean;
  enabled?: boolean;
}) {
  const user = useUserRef();
  return useQuery({
    queryKey: ["records", "highlights", user, matches, date, full],
    queryFn: () =>
      getHighlights({
        user,
        matches: matches ?? "all",
        date,
        ...(full && { limit: HIGHLIGHT_MAX }),
      }),
    enabled,
  });
}
