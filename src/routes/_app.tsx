import { createFileRoute, Outlet } from "@tanstack/react-router";

import Nav from "@/components/nav";

/** Pages with the top nav: matches, teams, players, records, rivalries, guide. */
export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  return (
    <div>
      <Nav />
      <main className="mx-auto w-full max-w-7xl p-4">
        <Outlet />
      </main>
    </div>
  );
}
