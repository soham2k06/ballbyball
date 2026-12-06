import { Metadata } from "next";

import { getSharedUserName } from "@/lib/server/shared-user";
import { checkSession } from "@/lib/utils";

import TeamList from "@/features/teams/list";

export const metadata: Metadata = {
  title: "Teams | BallByBall",
  description: "Add, edit, and delete teams. List of all teams.",
};

interface Props {
  searchParams: Promise<{ user?: string }>;
}

async function Teams({ searchParams }: Props) {
  const { user: userRef } = await searchParams;
  if (!userRef) await checkSession();

  const sharedName = await getSharedUserName(userRef);

  return <TeamList userRef={userRef ?? null} sharedName={sharedName} />;
}

export default Teams;
