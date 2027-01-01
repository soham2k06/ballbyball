import { createFileRoute, redirect } from "@tanstack/react-router";

/** Moved to /versus. Links shared from here keep working, with the same two players. */
export const Route = createFileRoute("/_app/players_/compare")({
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/versus", search: { ...search, tab: "compare" }, replace: true });
  },
});
