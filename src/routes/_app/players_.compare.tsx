import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";

import ComparePage from "@/features/players/profile/compare-page";

export const Route = createFileRoute("/_app/players_/compare")({
  head: () => ({
    meta: [
      { title: "Compare players - BallByBall" },
      { name: "description", content: "Two players side by side" },
    ],
  }),
  // Read with nuqs on the page; declared here so links can pre-pick a player.
  validateSearch: (
    search: Record<string, unknown>,
  ): { a?: string; b?: string } => ({
    ...(typeof search.a === "string" && { a: search.a }),
    ...(typeof search.b === "string" && { b: search.b }),
  }),
  beforeLoad: requireSessionOrShare,
  component: ComparePage,
});
