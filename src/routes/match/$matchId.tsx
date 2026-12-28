import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";

import MatchLoader from "@/features/match/scorer/match-loader";

export const Route = createFileRoute("/match/$matchId")({
  head: () => ({
    meta: [
      { title: "Match - BallByBall" },
      { name: "description", content: "Match details. Start scoring here" },
    ],
  }),
  beforeLoad: requireSessionOrShare,
  component: Match,
});

function Match() {
  const { matchId } = Route.useParams();
  const { user: userRef } = Route.useSearch();

  return (
    <div className="p-3 sm:p-4">
      <div className="flex h-full flex-col items-center md:justify-center">
        {/* Keyed: a player's form links straight to another match. */}
        <MatchLoader
          key={matchId}
          matchId={matchId}
          userRef={userRef ?? null}
        />
      </div>
    </div>
  );
}
