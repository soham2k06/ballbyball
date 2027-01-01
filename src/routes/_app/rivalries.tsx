import { createFileRoute, redirect } from "@tanstack/react-router";

/** Moved to /versus. Links shared from here keep working, with whoever they pointed at. */
export const Route = createFileRoute("/_app/rivalries")({
  beforeLoad: ({ search }) => {
    const { all, ...rest } = search as Record<string, string | undefined>;
    throw redirect({ to: "/versus", search: { ...rest, ...(all && { tab: "all" }) }, replace: true });
  },
});
