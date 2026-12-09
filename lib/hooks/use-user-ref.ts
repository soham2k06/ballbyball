import { useSearch } from "@tanstack/react-router";

/** Owner id from a `?user=` share link, or null on your own pages. */
export function useUserRef() {
  return useSearch({ strict: false, select: (search) => search.user ?? null });
}
