import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";

import { CapsProvider } from "@/contexts/caps-context";

import PlayerPage from "@/features/players/profile/player-page";

export const Route = createFileRoute("/_app/players_/$playerId")({
  head: () => ({
    meta: [
      { title: "Player - BallByBall" },
      { name: "description", content: "Player stats and match history" },
    ],
  }),
  beforeLoad: requireSessionOrShare,
  component: Page,
});

function Page() {
  const { playerId } = Route.useParams();
  return (
    <CapsProvider>
      {/* Keyed so an expanded match list doesn't carry over to another player. */}
      <PlayerPage key={playerId} playerId={playerId} />
    </CapsProvider>
  );
}
