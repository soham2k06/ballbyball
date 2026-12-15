import { useCollaborators } from "@/api-hooks/use-collaborators";
import { useAppSession } from "@/lib/auth/use-session";

import { useUserRef } from "./use-user-ref";

/**
 * Whether the signed-in user may change the profile on screen: their own, or
 * one they joined by invite. A plain share link is read only. `isLoading` is
 * true while that's still being checked on a shared page.
 */
export function useCanEdit() {
  const userRef = useUserRef();
  const session = useAppSession();
  const shared =
    !!userRef && !!session && userRef.toLowerCase() !== session.user.code;
  const { data, isPending } = useCollaborators();

  if (!session)
    return { canEdit: false, isLoading: false, isCollaborator: false };
  if (!shared)
    return { canEdit: true, isLoading: false, isCollaborator: false };
  const ref = userRef!.toLowerCase();
  const joined = !!data?.profiles.some(
    (p) => p.code === ref || p.ownerId === userRef,
  );
  return { canEdit: joined, isLoading: isPending, isCollaborator: joined };
}
