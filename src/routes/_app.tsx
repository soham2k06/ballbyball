import { createFileRoute, Outlet } from "@tanstack/react-router";

import Nav from "@/components/nav";

/** Pages with the main navigation: top bar on wide screens, bottom tabs on phones (the extra padding clears them). */
export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  return (
    <div className="min-h-dvh bg-page">
      <Nav />
      <main className="mx-auto w-full max-w-7xl p-4 max-lg:pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>
    </div>
  );
}
