import { createFileRoute } from "@tanstack/react-router";

import { requireSessionOrShare } from "@/lib/auth/guards";

import { CapsProvider } from "@/contexts/caps-context";

import Versus from "@/features/versus";

export interface VersusSearch {
  tab?: string;
  a?: string;
  b?: string;
  date?: string;
}

export const Route = createFileRoute("/_app/versus")({
  head: () => ({
    meta: [
      { title: "Versus | Ballbyball" },
      {
        name: "description",
        content: "Batters against bowlers, and any two players side by side.",
      },
    ],
  }),
  // Read with nuqs on the page; declared here so links can pick the tab and players.
  validateSearch: (search: Record<string, unknown>): VersusSearch => ({
    ...(typeof search.tab === "string" && { tab: search.tab }),
    ...(typeof search.a === "string" && { a: search.a }),
    ...(typeof search.b === "string" && { b: search.b }),
    ...(typeof search.date === "string" && { date: search.date }),
  }),
  beforeLoad: requireSessionOrShare,
  component: VersusPage,
});

function VersusPage() {
  return (
    <CapsProvider>
      <Versus />
    </CapsProvider>
  );
}
