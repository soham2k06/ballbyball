import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";

import { CapsProvider } from "@/contexts/caps-context";

import RivalriesList from "@/features/rivalries";

export const Route = createFileRoute("/_app/rivalries")({
  head: () => ({
    meta: [
      { title: "Rivalries - Ballbyball" },
      {
        name: "description",
        content: "Explore the biggest rivalries between your players.",
      },
    ],
  }),
  beforeLoad: requireSessionOrShare,
  component: Rivalries,
});

function Rivalries() {
  return (
    <div className="w-full">
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Rivalries
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Head-to-head records between batters and bowlers.
        </p>
      </div>
      <CapsProvider>
        <RivalriesList />
      </CapsProvider>
    </div>
  );
}
