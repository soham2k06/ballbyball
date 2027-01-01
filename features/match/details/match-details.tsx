import { useState } from "react";

import { Award, Flame, Undo2 } from "lucide-react";

import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import { resultOf, type Lineup, type MatchState } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import AlertNote from "@/components/alert-note";
import { Button } from "@/components/ui/button";

import ShareMatchButton from "@/features/match/share-match-button";
import {
  matchAwards,
  matchPerformances,
} from "@/features/match/stats/performance";

import AwardCard from "./award-card";
import InningsSummary from "./innings-summary";
import { MAIN_SIDE, PAIR } from "./layout";
import LiveNow from "./live-now";
import MatchTabs from "./match-tabs";
import Milestones from "./milestones";
import MvpList from "./mvp-list";
import Scoreboard from "./scoreboard";

interface MatchDetailsProps {
  match: MatchExtended;
  state: MatchState;
  /** Who's batting and bowling, while the match is live. */
  lineup: Lineup;
  hasEnded: boolean;
  /** Undo the last ball (or resume a match ended early). Hidden when absent. */
  onUndo?: () => void;
  undoLabel?: string;
  /** Shown after a tie: play a(nother) super over to decide the match. */
  onSuperOver?: () => void;
  /** Shown above the scores, for whoever is scoring, e.g. that something isn't saved. */
  status?: React.ReactNode;
}

/** The match page once scoring is done, and what viewers who can't score see throughout. */
function MatchDetails({
  match,
  state,
  lineup,
  hasEnded,
  onUndo,
  undoLabel = "Undo",
  onSuperOver,
  status,
}: MatchDetailsProps) {
  const ownerRef = useOwnerRef();
  const [confirmUndo, setConfirmUndo] = useState(false);

  const result = hasEnded ? resultOf(state, hasEnded) : null;
  const awards = result ? matchAwards(match, state, result) : null;
  const performances = awards?.ranking ?? matchPerformances(match, state, null);

  const players = match.teams.flatMap((t) => t.players);
  const names = new Map(players.map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? "Unknown";

  const summaries = state.innings.map((inn) => (
    <InningsSummary
      key={inn.index}
      innings={inn}
      performances={performances}
      state={state}
    />
  ));

  const milestones = (
    <Milestones matchId={match.id} state={state} nameOf={nameOf} />
  );

  return (
    <MatchTabs
      match={match}
      state={state}
      hasEnded={hasEnded}
      first="Summary"
      actions={
        <>
          {onUndo && (
            <Button
              variant="ghost"
              // Undoing takes a ball off a finished match; resuming only reopens it.
              onClick={() =>
                undoLabel === "Undo" ? setConfirmUndo(true) : onUndo()
              }
              className="h-10 px-3"
            >
              <Undo2 className="mr-1.5 size-4" />
              {undoLabel}
            </Button>
          )}
          <ShareMatchButton
            matchId={match.id}
            matchName={match.name}
            ownerRef={ownerRef}
            result={result?.text}
            className="size-10"
          />
        </>
      }
    >
      <div className="space-y-3">
        {status}
        <Scoreboard
          match={match}
          state={state}
          result={result}
          onSuperOver={onSuperOver}
        />
        {!hasEnded && (
          <LiveNow state={state} lineup={lineup} players={players} />
        )}
        {awards?.potm && (
          <div className={cn(awards.fighter && PAIR)}>
            <AwardCard
              title="Player of the match"
              icon={Award}
              tone="amber"
              player={awards.potm}
              state={state}
            />
            {awards.fighter && (
              <AwardCard
                title="Best fighter"
                icon={Flame}
                tone="rose"
                player={awards.fighter}
                state={state}
              />
            )}
          </div>
        )}
        {awards?.ranking.length ? (
          <div className={MAIN_SIDE}>
            <div className="min-w-0 space-y-3">
              {summaries}
              {milestones}
            </div>
            <MvpList ranking={awards.ranking} state={state} />
          </div>
        ) : (
          <>
            <div className={PAIR}>{summaries}</div>
            {milestones}
          </>
        )}
      </div>

      {onUndo && (
        <AlertNote
          open={confirmUndo}
          setOpen={setConfirmUndo}
          onConfirm={onUndo}
          content="This removes the last ball and opens the match for scoring again. The result and awards go until it's finished once more."
          noLoading
        />
      )}
    </MatchTabs>
  );
}

export default MatchDetails;
