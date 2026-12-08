import { Metadata } from "next";

import AllTimeLeaders from "@/features/records/all-time-leaders";
import RecordsList from "@/features/records/records-list";

export const metadata: Metadata = {
  title: "Records | Ballbyball",
  description: "Player records",
};

function RecordsPage() {
  return (
    <div className="w-full">
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Records</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Leaderboards across your matches. Filter by date or recent matches.
        </p>
      </div>
      <AllTimeLeaders />
      <RecordsList />
    </div>
  );
}

export default RecordsPage;
