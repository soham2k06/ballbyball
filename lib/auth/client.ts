import { createAuthClient } from "better-auth/react";

import { trackSignedOut, trackSignInStarted } from "@/lib/analytics";

export const authClient = createAuthClient();

export function signInWithGoogle(
  callbackURL = window.location.pathname + window.location.search,
) {
  trackSignInStarted();
  return authClient.signIn.social({ provider: "google", callbackURL });
}

export async function signOut() {
  await authClient.signOut();
  trackSignedOut();
  window.location.href = "/";
}
