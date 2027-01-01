import { signInWithGoogle } from "@/lib/auth/client";
import { useAppSession } from "@/lib/auth/use-session";

import { useUserRef } from "./use-user-ref";

type NavPath = "/matches" | "/teams" | "/players" | "/records" | "/versus" | "/scorer" | "/guide" | "/you";

/** Pages that work without an account. */
const PUBLIC_PATHS: NavPath[] = ["/scorer", "/guide", "/you"];

/**
 * Props for a link in the main navigation. It keeps the profile on screen, and
 * on a private page signed out it starts sign-in and comes back to that page.
 */
export function usePrivateLink() {
  const session = useAppSession();
  const userRef = useUserRef();

  return (to: NavPath) =>
    session || userRef || PUBLIC_PATHS.includes(to)
      ? { to, search: { user: userRef ?? undefined } }
      : { to: "/" as const, onClick: () => void signInWithGoogle(to) };
}
