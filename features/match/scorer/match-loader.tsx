import { useMatch } from "@/lib/hooks";
import { useCanEdit } from "@/lib/hooks/use-can-edit";

import ScorerLayout from "./main-layout";
import NoMatchFound from "./no-match-found";
import ScorerSkeleton from "./scorer-skeleton";

interface MatchLoaderProps {
  matchId: string;
  userRef: string | null;
}

function MatchLoader({ matchId, userRef }: MatchLoaderProps) {
  const { canEdit, isLoading: accessLoading } = useCanEdit();
  const { match, isLoading } = useMatch(matchId, userRef, { poll: !canEdit });

  // Wait for access too: the scorer can't switch between read only and scoring once mounted.
  if (isLoading || accessLoading) return <ScorerSkeleton />;

  return match ? (
    <ScorerLayout match={match} userRef={userRef} readOnly={!canEdit} />
  ) : (
    <NoMatchFound />
  );
}

export default MatchLoader;
