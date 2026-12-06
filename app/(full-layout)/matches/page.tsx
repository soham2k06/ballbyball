import { Metadata } from "next";

import { getSharedUserName } from "@/lib/server/shared-user";
import { checkSession } from "@/lib/utils";

import MatchList from "@/features/matches/list";

export const metadata: Metadata = {
  title: "Matches - BallByBall",
  description: "List of matches",
};

interface Props {
  searchParams: Promise<{ user?: string; size?: string }>;
}

async function Matches({ searchParams }: Props) {
  const { user: userRef } = await searchParams;
  if (!userRef) await checkSession();

  const sharedName = await getSharedUserName(userRef);

  return <MatchList sharedName={sharedName} />;
}

export default Matches;
