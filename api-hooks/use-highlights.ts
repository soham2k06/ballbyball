import { useQuery } from "@tanstack/react-query";

import { getHighlights } from "@/services/get-highlights";

import { useUserRef } from "@/lib/hooks/use-user-ref";

/** Match-level records for the records page, with its date / matches filters. */
export function useHighlights({ matches, date }: { matches: string | null; date: string | null }) {
  const user = useUserRef();
  return useQuery({
    queryKey: ["records", "highlights", user, matches, date],
    queryFn: () => getHighlights({ user, matches: matches ?? "10", date }),
  });
}
