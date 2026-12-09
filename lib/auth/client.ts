import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient();

export function signInWithGoogle(
  callbackURL = window.location.pathname + window.location.search,
) {
  return authClient.signIn.social({ provider: "google", callbackURL });
}

export async function signOut() {
  await authClient.signOut();
  window.location.href = "/";
}
