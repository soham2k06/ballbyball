import { useState } from "react";

import { useQueryClient } from "@tanstack/react-query";

import type { MatchesResponse } from "@/api-hooks/use-matches";
import { useMatch } from "@/lib/hooks";
import { useCanEdit } from "@/lib/hooks/use-can-edit";
import { replay } from "@/lib/scoring";
import { matchSetup } from "@/lib/hooks/use-scorer";

import DetailsSkeleton from "@/features/match/details/details-skeleton";

import ScorerLayout from "./main-layout";
import NoMatchFound from "./no-match-found";
import ScorerSkeleton from "./scorer-skeleton";

interface MatchLoaderProps {
  matchId: string;
  userRef: string | null;
}

function MatchLoader({ matchId, userRef }: MatchLoaderProps) {
  const { canEdit, isLoading: accessLoading } = useCanEdit();
  const { match, isLoading, isRefreshing } = useMatch(matchId, userRef, { poll: !canEdit });

  const qc = useQueryClient();

  // The scorer copies the balls when it opens, so an out-of-date copy would put its
  // next ball in conflict. Once open it keeps itself current, and must stay mounted.
  const [opened, setOpened] = useState(false);
  const ready = !isLoading && !accessLoading && (opened || !canEdit || !isRefreshing);
  if (ready && !opened) setOpened(true);

  // Wait for access too: the scorer can't switch between read only and scoring once mounted.
  if (!ready) {
    // Coming from the matches list, it's already known whether the match is finished.
    const listed = qc
      .getQueriesData<Partial<MatchesResponse>>({ queryKey: ["matches"] })
      .flatMap(([, data]) => data?.matches ?? [])
      .find((m) => m.id === matchId);
    const state = listed?.teams.length === 2 ? replay(matchSetup(listed), listed.ballEvents) : null;
    return listed?.hasEnded || state?.isOver || (!canEdit && !accessLoading) ? (
      <DetailsSkeleton />
    ) : (
      <ScorerSkeleton
        stage={!listed || !state ? "first" : !listed.ballEvents.length ? "new" : state.current ? "chase" : "first"}
        squadSize={state?.innings[0].battingTeam.playerIds.length}
      />
    );
  }

  return match ? <ScorerLayout match={match} userRef={userRef} readOnly={!canEdit} /> : <NoMatchFound />;
}

export default MatchLoader;
