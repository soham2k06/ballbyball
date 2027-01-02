import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";

import axios from "axios";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { withOwner } from "@/lib/owner-url";
import { queryKeys } from "@/lib/query-keys";
import { refreshAfterMatchChanged, refreshAfterTeamChanged } from "@/lib/query-refresh";
import {
  CreateMatchSchema,
  MatchSquadsSchema,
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
  const { data, dataUpdatedAt, isStale, isPlaceholderData, isFetching, isFetched } = useQuery({
    ...getMatchesQueryOptions(params),
    placeholderData: keepPreviousData,
  });
  return {
    matches: data?.matches ?? NO_ITEMS,
    matchesCount: data?.count ?? 0,
    /** When this list came from the server, or null while it's out of date or for another page. */
    freshSince: isStale || isPlaceholderData ? null : dataUpdatedAt,
    isLoading: isFetching,
    isFetched,
  };
}

export function getMatchDetailQueryOptions(
  id: string,
  userRef?: string | null,
  /** Viewers only: the revision they were last told about. */
  latestRevision?: () => number | undefined,
) {
  return {
    queryKey: queryKeys.matches.detail(id),
    queryFn: async () => {
      const rev = userRef ? latestRevision?.() : undefined;
      const { data } = await axios.get<MatchExtended>(
        withOwner(`/api/matches/${id}`, userRef) + (rev === undefined ? "" : `&rev=${rev}`),
      );
      return data;
    },
  };
}

/**
 * Opens matches from a list at once: a list item holds everything the match page
 * needs, so there's nothing to fetch. `updatedAt` is when the list was loaded, so
 * the copy goes out of date with it. Newer or invalidated copies are left alone.
 */
export function seedMatchDetails(qc: QueryClient, matches: MatchExtended[], updatedAt: number) {
  for (const match of matches) {
    const queryKey = queryKeys.matches.detail(match.id);
    const cached = qc.getQueryState(queryKey);
    if (cached && (cached.isInvalidated || cached.dataUpdatedAt >= updatedAt)) continue;
    qc.setQueryData(queryKey, match, { updatedAt });
  }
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
    ...getMatchDetailQueryOptions(id, userRef, () =>
      poll ? qc.getQueryData<RevisionResponse>(queryKeys.matches.revision(id))?.revision : undefined,
    ),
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
    // Only forwards: the cached revision can briefly lag behind the match itself.
    if (match && latest && latest.revision > match.revision)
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

/** Who is on each side of a match. Its teams change with it, so their lists refresh too. */
export function useUpdateMatchSquads() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async ({ id, ...payload }: MatchSquadsSchema & { id: string }) => {
      const { data } = await axios.patch(withOwner(`/api/matches/${id}/squads`, userRef), payload);
      return data;
    },
    onSuccess: () => refreshAfterTeamChanged(qc),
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
