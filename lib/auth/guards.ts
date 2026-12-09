import { redirect } from "@tanstack/react-router";

import type { AppSession } from "./session.functions";

/**
 * Private pages are visible to their owner, or to anyone holding a `?user=`
 * share link. Everyone else goes back to the landing page.
 */
export function requireSessionOrShare({
  context,
  search,
}: {
  context: { session: AppSession };
  search: { user?: string };
}) {
  if (!search.user && !context.session) throw redirect({ to: "/" });
}
