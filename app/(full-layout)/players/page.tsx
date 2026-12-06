import { Metadata } from "next";

import { getSharedUserName } from "@/lib/server/shared-user";
import { checkSession } from "@/lib/utils";

import PlayerList from "@/features/players/list";

export const metadata: Metadata = {
  title: "Players - BallByBall",
  description: "List of players",
};

interface Props {
  searchParams: Promise<{ user?: string }>;
}

async function page({ searchParams }: Props) {
  const { user: userRef } = await searchParams;
  if (!userRef) await checkSession();

  const sharedName = await getSharedUserName(userRef);

  return <PlayerList userRef={userRef} sharedName={sharedName} />;
}

export default page;
