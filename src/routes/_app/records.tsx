import { createFileRoute } from "@tanstack/react-router";

import AllTimeLeaders from "@/features/records/all-time-leaders";
import RecordsList from "@/features/records/records-list";

export const Route = createFileRoute("/_app/records")({
  head: () => ({
    meta: [
      { title: "Records | Ballbyball" },
      { name: "description", content: "Player records" },
    ],
  }),
  component: RecordsPage,
});

function RecordsPage() {
  return (
    <div className="w-full">
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Records
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Leaderboards across your matches. Filter by date or recent matches.
        </p>
      </div>
      <AllTimeLeaders />
      <RecordsList />
    </div>
  );
}
