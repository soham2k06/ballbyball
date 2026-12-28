import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";

import axios from "axios";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { withOwner } from "@/lib/owner-url";
import { queryKeys } from "@/lib/query-keys";
import { refreshAfterMatchChanged } from "@/lib/query-refresh";
import {
  CreateMatchSchema,
  UpdateMatchSchema,
} from "@/lib/validation/match";
import type { RevisionResponse } from "@/lib/validation/sync";
import { MatchExtended } from "@/types";


// Stable while loading, so effects depending on the list don't re-run every render.
const NO_ITEMS: never[] = [];

export interface MatchesParams {
  page?: string | null;
  pageSize?: string | null;
  sort?: string | null;
  search?: string | null;
  userRef?: string | null;
}

export interface MatchesResponse {
  matches: MatchExtended[];
  count: number;
}

function buildMatchesUrl(params: MatchesParams) {
  const sp = new URLSearchParams();
  if (params.page) sp.set("page", params.page);
  if (params.pageSize) sp.set("pageSize", params.pageSize);
  if (params.sort) sp.set("sort", params.sort);
  if (params.search) sp.set("search", params.search);
  if (params.userRef) sp.set("user", params.userRef);
  const q = sp.toString();
  return `/api/matches${q ? `?${q}` : ""}`;
}

export function getMatchesQueryOptions(params: MatchesParams = {}) {
  return {
    queryKey: queryKeys.matches.all(params),
    queryFn: async () => {
      const { data } = await axios.get<MatchesResponse>(buildMatchesUrl(params));
      return data;
    },
  };
}

export function useMatches(params: MatchesParams = {}) {
  const { data, isFetching, isFetched } = useQuery({
    ...getMatchesQueryOptions(params),
    placeholderData: keepPreviousData,
  });
  return {
    matches: data?.matches ?? NO_ITEMS,
    matchesCount: data?.count ?? 0,
    isLoading: isFetching,
    isFetched,
  };
}

export function getMatchDetailQueryOptions(
  id: string,
  userRef?: string | null,
) {
  const params = userRef ? `?user=${userRef}` : "";
  return {
    queryKey: queryKeys.matches.detail(id),
    queryFn: async () => {
      const { data } = await axios.get<MatchExtended>(
        `/api/matches/${id}${params}`,
      );
      return data;
    },
  };
}

/** How often shared (read-only) viewers check for new balls. */
const LIVE_POLL_MS = 4000;

/**
 * One match. Viewers who can't score it (`poll`) check for new balls while it's
 * live; scorers don't need to, their own sync keeps them current.
 */
export function useMatch(id: string, userRef?: string | null, { poll = !!userRef }: { poll?: boolean } = {}) {
  const qc = useQueryClient();
  const { data: match, isLoading, isFetched, isFetching, failureCount } = useQuery({
    ...getMatchDetailQueryOptions(id, userRef),
    enabled: !!id,
  });

  // Live updates for shared viewers: poll the (tiny) revision while the match
  // is in progress and the tab is visible; refetch the match when it changes.
  const live = poll && !!match && !match.hasEnded;
  const { data: latest } = useQuery({
    queryKey: queryKeys.matches.revision(id),
    queryFn: async () => {
      const { data } = await axios.get<RevisionResponse>(
        withOwner(`/api/matches/${id}/revision`, userRef),
      );
      return data;
    },
    enabled: live,
    staleTime: 0,
    refetchInterval: LIVE_POLL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (match && latest && latest.revision !== match.revision)
      void qc.invalidateQueries({
        queryKey: queryKeys.matches.detail(id),
        exact: true,
      });
  }, [latest, match, id, qc]);

  return {
    match,
    isLoading,
    isFetched,
    /** Newer data is on its way. False once a try fails, so bad signal doesn't hold anything up. */
    isRefreshing: isFetching && !failureCount,
  };
}

export function useCreateMatch() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (payload: CreateMatchSchema) => {
      const { data } = await axios.post<{ id: string }>(withOwner("/api/matches", userRef), payload);
      return data;
    },
    onSuccess: () => refreshAfterMatchChanged(qc),
  });
}

export function useUpdateMatch() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateMatchSchema) => {
      const { data } = await axios.patch(withOwner(`/api/matches/${id}`, userRef), payload);
      return data;
    },
    onSuccess: () => refreshAfterMatchChanged(qc),
  });
}

export function useDeleteMatch() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await axios.delete(withOwner(`/api/matches/${id}`, userRef));
      return data;
    },
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: queryKeys.matches.detail(id) });
      return refreshAfterMatchChanged(qc);
    },
  });
}
