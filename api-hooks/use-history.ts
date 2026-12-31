import { useQuery } from "@tanstack/react-query";
import axios from "axios";

import { unpackHistory, type PackedHistory } from "@/lib/history";
import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { withOwner } from "@/lib/owner-url";
import { queryKeys } from "@/lib/query-keys";

/** `viewer`: only looking at someone's share link, so a slightly older shared copy will do. */
export function getHistoryQueryOptions(userRef: string | null, viewer = false) {
  return {
    queryKey: queryKeys.history(userRef),
    queryFn: async () => {
      const url = withOwner("/api/history", userRef) + (userRef && viewer ? "&viewer=1" : "");
      return unpackHistory((await axios.get<PackedHistory>(url)).data);
    },
    // Replaced whole: comparing thousands of balls with the last copy gains nothing.
    structuralSharing: false,
  };
}

/**
 * Every match on the profile on screen. Records, profiles, caps and head-to-heads
 * are all worked out from it (lib/history), so however many components ask, and
 * whatever the filters, it's one request.
 */
export function useHistory({ enabled = true }: { enabled?: boolean } = {}) {
  const userRef = useUserRef();
  const { canEdit, isLoading } = useCanEdit();
  return useQuery({
    ...getHistoryQueryOptions(userRef, !canEdit),
    enabled: enabled && !isLoading,
  });
}
