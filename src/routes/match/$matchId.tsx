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
    // Keyed: a player's form links straight to another match.
    <MatchLoader key={matchId} matchId={matchId} userRef={userRef ?? null} />
  );
}
