import type { QueryClient } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";

import prisma from "@/lib/db/prisma";
import { getSharedUserName as findSharedUserName } from "@/lib/server/shared-user";

/** Display name of the owner of a shared (`?user=`) page, or null. */
export const getSharedUserName = createServerFn({ method: "GET" })
  .validator((userRef: string | undefined) => userRef)
  .handler(({ data: userRef }) => findSharedUserName(userRef));

/** Public totals shown on the landing page. */
export const getSiteStats = createServerFn({ method: "GET" }).handler(
  async () => {
    const [users, matches, teams, players] = await Promise.all([
      prisma.user.count(),
      prisma.match.count(),
      prisma.team.count(),
      prisma.player.count(),
    ]);
    return { users, matches, teams, players };
  },
);

/**
 * Route loader helper: the share-link owner's name, or null without `?user=`.
 * Cached in React Query so hover preloads and repeat visits skip the server.
 */
export function loadSharedUserName(queryClient: QueryClient, userRef: string | undefined) {
  if (!userRef) return null;
  return queryClient.ensureQueryData({
    queryKey: ["shared-user-name", userRef],
    queryFn: () => getSharedUserName({ data: userRef }),
    staleTime: Infinity,
  });
}
