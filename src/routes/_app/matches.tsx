import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";
import { loadSharedUserName } from "@/lib/server-data.functions";

import MatchList from "@/features/matches/list";

export const Route = createFileRoute("/_app/matches")({
  head: () => ({
    meta: [
      { title: "Matches - BallByBall" },
      { name: "description", content: "List of matches" },
    ],
  }),
  beforeLoad: requireSessionOrShare,
  loaderDeps: ({ search }) => ({ user: search.user }),
  loader: ({ context, deps }) => loadSharedUserName(context.queryClient, deps.user),
  component: Page,
});

function Page() {
  const sharedName = Route.useLoaderData();
  return <MatchList sharedName={sharedName} />;
}
