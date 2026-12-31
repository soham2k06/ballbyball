import { playerMatchesOf } from "@/lib/history";

import { useHistory } from "./use-history";

export function usePlayerMatches(id: string | undefined) {
  const { data, isPending, isFetching, error } = useHistory({ enabled: !!id });
  return {
    data: id && data ? playerMatchesOf(data, id) : undefined,
    isLoading: !!id && isPending,
    isFetching,
    error,
  };
}
