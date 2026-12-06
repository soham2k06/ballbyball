"use client";

import { useMatch } from "@/lib/hooks";

import ScorerLayout from "./main-layout";
import NoMatchFound from "./no-match-found";
import ScorerSkeleton from "./scorer-skeleton";

interface MatchLoaderProps {
  matchId: string;
  userRef: string | null;
}

function MatchLoader({ matchId, userRef }: MatchLoaderProps) {
  const { match, isLoading } = useMatch(matchId, userRef);

  if (isLoading) return <ScorerSkeleton />;

  return match ? (
    <ScorerLayout match={match} userRef={userRef} />
  ) : (
    <NoMatchFound />
  );
}

export default MatchLoader;
