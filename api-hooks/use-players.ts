import { Player } from "@prisma/client";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import axios from "axios";

import { recordsOf } from "@/lib/history";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { withOwner } from "@/lib/owner-url";
import { queryKeys } from "@/lib/query-keys";
import {
  refreshAfterPlayerAdded,
  refreshAfterPlayerChanged,
} from "@/lib/query-refresh";
import { calcBestPerformance, getMVP } from "@/lib/utils";
import {
  CreatePlayerSchema,
  UpdatePlayerSchema,
} from "@/lib/validation/player";

import { getHistoryQueryOptions } from "./use-history";

// Stable while loading, so effects depending on the list don't re-run every render.
const NO_ITEMS: never[] = [];

type PlayerSimple = Pick<Player, "id" | "name" | "code" | "order">;

export interface PlayersParams {
  page?: string | null;
  pageSize?: string | null;
  search?: string | null;
  userRef?: string | null;
}

function buildPlayersUrl(params: PlayersParams) {
  const sp = new URLSearchParams();
  if (params.page) sp.set("page", params.page);
  if (params.pageSize) sp.set("pageSize", params.pageSize);
  if (params.search) sp.set("search", params.search);
  if (params.userRef) sp.set("user", params.userRef);
  const q = sp.toString();
  return `/api/players${q ? `?${q}` : ""}`;
}

export function getPlayersQueryOptions(params: PlayersParams = {}) {
  return {
    queryKey: queryKeys.players.all(params),
    queryFn: async () => {
      const { data } = await axios.get<{
        players: PlayerSimple[];
        count: number;
      }>(buildPlayersUrl(params));
      return data;
    },
  };
}

/** Players of the profile on screen (the `?user=` ref) unless `params.userRef` says otherwise. */
export function usePlayers(params: PlayersParams = {}) {
  const urlRef = useUserRef();
  const userRef = params.userRef === undefined ? urlRef : params.userRef;
  const { data, isFetching, isFetched } = useQuery({
    ...getPlayersQueryOptions({ ...params, userRef: userRef || undefined }),
    placeholderData: keepPreviousData,
  });
  return {
    players: data?.players ?? NO_ITEMS,
    playersCount: data?.count ?? 0,
    isLoading: isFetching,
    isFetched,
  };
}

/**
 * Players ranked by form: MVP points over all their matches (same scoring as
 * the Records → MVP table). Players who haven't played aren't included.
 */
export function useSortedPlayersByPerformance(options?: { enabled?: boolean }) {
  const qc = useQueryClient();
  const userRef = useUserRef();
  const {
    data: sortedPlayers = NO_ITEMS,
    isFetched,
    refetch,
    isFetching,
  } = useQuery({
    ...options,
    queryKey: [...queryKeys.players.performance, userRef],
    queryFn: async () => {
      const records = recordsOf(
        await qc.fetchQuery({ ...getHistoryQueryOptions(userRef), staleTime: 5 * 60_000 }),
        { matches: "all", date: null },
      );
      return calcBestPerformance({ playersPerformance: getMVP(records) })
        .map((p) => ({
          id: p.playerId,
          name: p.name,
          points: Math.round(p.points ?? 0),
        }))
        .sort((a, b) => b.points - a.points);
    },
  });
  return {
    sortedPlayers: sortedPlayers as {
      id: string;
      name: string;
      points: number;
    }[],
    isLoading: isFetching,
    isSorted: isFetched,
    sort: refetch,
  };
}

export function useCreatePlayer() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (payload: CreatePlayerSchema) => {
      const { data } = await axios.post<{ id: string; name: string }>(withOwner("/api/players", userRef),
        payload,
      );
      return data;
    },
    onSuccess: () => refreshAfterPlayerAdded(qc),
  });
}

export function useCreateMultiplePlayers() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (names: string[]) => {
      const { data } = await axios.post(withOwner("/api/players/multiple", userRef), { names });
      return data;
    },
    onSuccess: () => refreshAfterPlayerAdded(qc),
  });
}

export function useUpdatePlayer() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdatePlayerSchema) => {
      const { data } = await axios.patch(withOwner(`/api/players/${id}`, userRef), payload);
      return data;
    },
    onSuccess: () => refreshAfterPlayerChanged(qc),
  });
}

export function useDeletePlayer() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await axios.delete(withOwner(`/api/players/${id}`, userRef));
      return data;
    },
    onSuccess: () => refreshAfterPlayerChanged(qc),
  });
}

export function useSortPlayers() {
  const qc = useQueryClient();
  const userRef = useUserRef();
  return useMutation({
    mutationFn: async ({ players }: { players: Player[] }) => {
      const { data } = await axios.patch(withOwner("/api/players/sort", userRef), { players });
      return data;
    },
    onSuccess: () => refreshAfterPlayerChanged(qc),
  });
}
