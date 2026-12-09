import { useAppSession } from "@/lib/auth/use-session";

import { useUserRef } from "./use-user-ref";

/** Share ref of whoever owns the data on screen: the `?user=` ref, or the signed-in user's code. */
export function useOwnerRef() {
  const userRef = useUserRef();
  const session = useAppSession();
  return userRef ?? session?.user.code ?? null;
}
