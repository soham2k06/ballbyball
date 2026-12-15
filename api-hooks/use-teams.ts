import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axios from "axios";

import { useUserRef } from "@/lib/hooks/use-user-ref";
import { withOwner } from "@/lib/owner-url";
import { queryKeys } from "@/lib/query-keys";
import { CreateTeamSchema, UpdateTeamSchema } from "@/lib/validation/team";
import { TeamWithPlayers } from "@/types";

// Stable while loading, so effects depending on the list don't re-run every render.
const NO_ITEMS: never[] = [];

export interface TeamsParams {
  page?: string | null;
  pageSize?: string | null;
  sort?: string | null;
  search?: string | null;
  userRef?: string | null;
}

function buildTeamsUrl(params: TeamsParams) {
  const sp = new URLSearchParams();
  if (params.page) sp.set("page", params.page);
  if (params.pageSize) sp.set("pageSize", params.pageSize);
  if (params.sort) sp.set("sort", params.sort);
  if (params.search) sp.set("search", params.search);
  if (params.userRef) sp.set("user", params.userRef);
  const q = sp.toString();
  return `/api/teams${q ? `?${q}` : ""}`;
}

export function getTeamsQueryOptions(params: TeamsParams = {}) {
  return {
    queryKey: queryKeys.teams.all(params),
    queryFn: async () => {
      const { data } = await axios.get<{ teams: TeamWithPlayers[]; count: number }>(
        buildTeamsUrl(params),
      );
      return data;
    },
  };
}

/** Teams of the profile on screen (the `?user=` ref) unless `params.userRef` says otherwise. */
export function useTeams(params: TeamsParams = {}) {
  const urlRef = useUserRef();
  const userRef = params.userRef === undefined ? urlRef : params.userRef;
  const {
    data,
    isFetching,
    isFetched,
  } = useQuery({
    ...getTeamsQueryOptions({ ...params, userRef: userRef || undefined }),
    placeholderData: keepPreviousData,
  });
  return {
    teams: data?.teams ?? NO_ITEMS,
    teamsCount: data?.count ?? 0,
    isLoading: isFetching,
    isFetching,
    isFetched,
  };
}

export function useCreateTeam() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (payload: CreateTeamSchema) => {
      const { data } = await axios.post<{ name: string }>(withOwner("/api/teams", userRef), payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.teams.all() }),
  });
}

export function useCreateMultipleTeams() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (teams: CreateTeamSchema[]) => {
      const { data } = await axios.post<{ names: string[] }>(withOwner("/api/teams/multiple", userRef), {
        teams,
      });
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.teams.all() }),
  });
}

export function useUpdateTeam() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateTeamSchema) => {
      const { data } = await axios.patch<{ name: string }>(withOwner(`/api/teams/${id}`, userRef), payload);
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.teams.all() }),
  });
}

export function useDeleteTeam() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await axios.delete(withOwner(`/api/teams/${id}`, userRef));
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.teams.all() }),
  });
}
