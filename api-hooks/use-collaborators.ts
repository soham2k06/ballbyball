import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";

import { track } from "@/lib/analytics";
import { useAppSession } from "@/lib/auth/use-session";
import { queryKeys } from "@/lib/query-keys";
import type {
  CollaboratorsResponse,
  InviteInfo,
} from "@/lib/validation/collaborator";

/** Your invite link, your collaborators, and the profiles you can score on. Signed-in only. */
export function useCollaborators() {
  const session = useAppSession();
  return useQuery({
    queryKey: queryKeys.collaborators,
    queryFn: async () =>
      (await axios.get<CollaboratorsResponse>("/api/collaborators")).data,
    enabled: !!session,
    staleTime: 5 * 60_000,
  });
}

/** Turns the invite link on, or resets it so the old link stops working. */
export function useResetInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await axios.post<{ token: string }>("/api/collaborators/invite")).data,
    onSuccess: () => {
      track("invite_link_created");
      return qc.invalidateQueries({ queryKey: queryKeys.collaborators });
    },
  });
}

export function useDisableInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await axios.delete("/api/collaborators/invite")).data,
    onSuccess: () => {
      track("invite_link_disabled");
      return qc.invalidateQueries({ queryKey: queryKeys.collaborators });
    },
  });
}

/** Removes a collaborator from your profile, or leaves someone else's. */
export function useRemoveCollaborator() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await axios.delete(`/api/collaborators/${id}`)).data,
    onSuccess: () => {
      track("collaborator_removed");
      return qc.invalidateQueries({ queryKey: queryKeys.collaborators });
    },
  });
}

export function useInvite(token: string) {
  return useQuery({
    queryKey: queryKeys.invite(token),
    queryFn: async () =>
      (await axios.get<InviteInfo>(`/api/invite/${token}`)).data,
    retry: false,
  });
}

export function useAcceptInvite(token: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await axios.post<{ ownerCode: string }>(`/api/invite/${token}`)).data,
    onSuccess: () => {
      track("invite_accepted");
      return qc.invalidateQueries({ queryKey: queryKeys.collaborators });
    },
  });
}
