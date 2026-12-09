import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";
import { loadSharedUserName } from "@/lib/server-data.functions";

import { CapsProvider } from "@/contexts/caps-context";

import TeamList from "@/features/teams/list";

export const Route = createFileRoute("/_app/teams")({
  head: () => ({
    meta: [
      { title: "Teams | BallByBall" },
      {
        name: "description",
        content: "Add, edit, and delete teams. List of all teams.",
      },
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
      <TeamList userRef={userRef ?? null} sharedName={sharedName} />
    </CapsProvider>
  );
}
