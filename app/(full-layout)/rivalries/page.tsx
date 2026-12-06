import { Metadata } from "next";

import { checkSession } from "@/lib/utils";

import RivalriesList from "@/features/rivalries";

export const metadata: Metadata = {
  title: "Rivalries - Ballbyball",
  description: "Explore the biggest rivalries between your players.",
};

interface Props {
  searchParams: Promise<{ user?: string }>;
}

async function Rivalries({ searchParams }: Props) {
  const { user: userRef } = await searchParams;
  if (!userRef) await checkSession();

  return (
    <div className="w-full">
      <div className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Rivalries</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Head-to-head records between batters and bowlers.
        </p>
      </div>
      <RivalriesList />
    </div>
  );
}

export default Rivalries;
