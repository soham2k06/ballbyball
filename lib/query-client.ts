import { QueryClient } from "@tanstack/react-query";

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000 * 5,
        refetchOnWindowFocus: false,
        // Only refetches stale data. Without it, a list that went out of date while
        // its page was closed (a player added elsewhere, say) stays old until a reload.
        refetchOnMount: true,
      },
    },
  });
}
