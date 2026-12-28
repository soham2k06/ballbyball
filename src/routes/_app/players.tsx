import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";
import { loadSharedUserName } from "@/lib/server-data.functions";

import { CapsProvider } from "@/contexts/caps-context";

import PlayerList from "@/features/players/list";
import { PlayerProfileProvider } from "@/features/players/profile/player-profile";

export const Route = createFileRoute("/_app/players")({
  head: () => ({
    meta: [
      { title: "Players - BallByBall" },
      { name: "description", content: "List of players" },
    ],
  }),
  beforeLoad: requireSessionOrShare,
  loaderDeps: ({ search }) => ({ user: search.user }),
  loader: ({ context, deps }) => loadSharedUserName(context.queryClient, deps.user),
  component: Page,
});

function Page() {
  const sharedName = Route.useLoaderData();
  const { user: userRef } = Route.useSearch();
  return (
    <CapsProvider>
      <PlayerProfileProvider>
        <PlayerList userRef={userRef} sharedName={sharedName} />
      </PlayerProfileProvider>
    </CapsProvider>
  );
}
