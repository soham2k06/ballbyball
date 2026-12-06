"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { toast } from "sonner";

import { StatsOpenProvider } from "@/contexts/stats-open-context";
import { useScorer } from "@/lib/hooks/use-scorer";
import {
  currentOver,
  isLegal,
  isRetirement,
  lastOverBowler,
  WICKET_KINDS,
  WICKET_META,
  type WicketKind,
} from "@/lib/scoring";
import type { MatchExtended, PlayerSimplified } from "@/types";

import { SelectBatsman, SelectBowler, type PlayerOption } from "@/features/match/players-selection";

import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

import BatsmanScores from "../player-scores/batsman";
import BowlerScores from "../player-scores/bowler";
import ScoreButtons from "../score-buttons";
import Tools from "../stats/tools";

import BallSummary from "./ball-summary";
import DangerActions from "./danger-actions";
import MatchSummary from "./match-summary";
import ScoreDisplay from "./score-display";
import { SyncConflictDialog, SyncStatus } from "./sync-status";
import TargetInfo from "./target-info";
import WicketDialog from "./wicket-dialog";

function ScorerLayout({ match, userRef }: { match: MatchExtended; userRef: string | null }) {
  const readOnly = !!userRef;
  const scorer = useScorer(match, readOnly);
  const { state, innings: inn, data, pending: pend, actions, sync } = scorer;
  const { balls, lineup } = data;

  // Matches marked finished by the old app before reaching a natural result
  // stay finished until the scorer explicitly resumes them.
  const [legacyEnded, setLegacyEnded] = useState(() => match.hasEnded && !state.isOver);
  const ended = state.isOver || legacyEnded;
  const [wicketKind, setWicketKind] = useState<WicketKind | null>(null);

  const players = useMemo(
    () => new Map<string, PlayerSimplified>(match.teams.flatMap((t) => t.players).map((p) => [p.id, p])),
    [match.teams],
  );
  const named = (id: string): PlayerSimplified => players.get(id) ?? { id, name: "Unknown" };

  // Announce innings / match completion when it happens (not on load).
  const prev = useRef({ current: state.current, isOver: state.isOver, ready: scorer.ready });
  useEffect(() => {
    const p = prev.current;
    if (p.ready && scorer.ready && !readOnly) {
      if (state.isOver && !p.isOver) toast.info("Match finished!");
      else if (state.current === 1 && p.current === 0) toast.info(`Innings break · Target ${state.target}`);
    }
    prev.current = { current: state.current, isOver: state.isOver, ready: scorer.ready };
  }, [state.current, state.isOver, state.target, scorer.ready, readOnly]);

  const canAct = scorer.ready && !readOnly && !ended && sync.status !== "conflict";
  const overBalls = currentOver(inn.balls);
  const slots = overBalls.length + (6 - overBalls.filter(isLegal).length);

  // ---------------------------------------------------------------- dialogs

  const retiredIds = new Set(
    inn.balls.filter(isRetirement).map((b) => b.wicket!.playerOutId),
  );
  const batsmanOptions: PlayerOption[] = inn.battingTeam.playerIds.map((id) => {
    const out = inn.outIds.includes(id);
    const batting = id === lineup.strikerId || id === lineup.nonStrikerId;
    return {
      ...named(id),
      disabled: out || batting,
      note: out ? "Out" : batting ? "Batting" : retiredIds.has(id) ? "Retired" : undefined,
    };
  });
  const lastBowler = lastOverBowler(state);
  const bowlerOptions: PlayerOption[] = inn.bowlingTeam.playerIds.map((id) => ({
    ...named(id),
    note: id === lastBowler ? "Bowled last over" : undefined,
  }));

  const needBatsmen = canAct && !wicketKind && pend.batsmenNeeded > 0;
  const needBowler = canAct && !wicketKind && !needBatsmen && pend.bowlerNeeded;
  const positions =
    !lineup.strikerId && !lineup.nonStrikerId
      ? ["Striker", "Non-striker"]
      : !lineup.strikerId
        ? ["Striker"]
        : ["Non-striker"];
  const undoFromDialog = balls.length ? () => actions.undo() : undefined;

  // ---------------------------------------------------------------- handlers

  function handleWicket(kind: WicketKind) {
    if (!lineup.strikerId) return;
    if (kind === "RETIRED_HURT") {
      if (lineup.nonStrikerId) setWicketKind(kind);
      else actions.retire(lineup.strikerId);
      return;
    }
    if (WICKET_META[kind].needsFielder) setWicketKind(kind);
    else actions.score({ runs: 0, wicket: { kind } });
  }

  function handleRestart() {
    setLegacyEnded(false);
    actions.restart();
  }

  function handleSummaryUndo() {
    if (legacyEnded) setLegacyEnded(false);
    else actions.undo();
  }

  return (
    <StatsOpenProvider>
      {!readOnly ? (
        <Card className="relative max-sm:w-full max-sm:border-0 max-sm:shadow-none sm:w-96 sm:p-2">
          <div className="absolute left-0 top-0 flex w-full items-center justify-between sm:p-2">
            <SyncStatus sync={sync} onRetry={actions.retrySync} />
            <DangerActions backLink="/matches" handleRestart={handleRestart} handleUndo={actions.undo} />
          </div>
          <CardContent className="max-sm:p-0">
            <ScoreDisplay
              curTeam={inn.battingTeam.name}
              runs={inn.runs}
              wickets={inn.wickets}
              totalBalls={inn.legalBalls}
              runRate={inn.runRate}
            />
            {state.current === 1 && state.target !== null && !state.isOver && (
              <TargetInfo
                runs={inn.runs}
                target={state.target}
                ballsRemaining={inn.maxBalls - inn.legalBalls}
                curTeam={inn.battingTeam.name}
              />
            )}

            <ul className="mt-6 flex justify-start gap-2 overflow-x-auto">
              {Array.from({ length: slots }, (_, i) => (
                <BallSummary key={i} ball={overBalls[i]} />
              ))}
            </ul>
          </CardContent>
          <div className="my-4" />

          <BatsmanScores
            players={inn.battingTeam.playerIds.map(named)}
            lineup={lineup}
            balls={inn.balls}
          />
          <div className="my-2 md:my-4" />
          <BowlerScores player={lineup.bowlerId ? named(lineup.bowlerId) : undefined} balls={inn.balls} />
          <Separator className="my-3" />
          <ScoreButtons
            onScore={(input) => actions.score(input)}
            onWicket={handleWicket}
            wicketKinds={WICKET_KINDS}
            onSwapStrike={actions.swapStrike}
            disabled={!canAct || !pend.canScore}
          />

          <div className="mt-4 md:mt-6" />
          <Tools match={match} scorer={scorer} />

          {/* DIALOGS — each is mounted fresh so no selection leaks between uses */}
          {needBatsmen && (
            <SelectBatsman
              key={`bat-${balls.length}-${pend.batsmenNeeded}`}
              open
              teamName={inn.battingTeam.name}
              players={batsmanOptions}
              count={pend.batsmenNeeded}
              positions={positions}
              onSubmit={(ids) => actions.selectBatsmen(ids)}
              onUndo={undoFromDialog}
            />
          )}
          {needBowler && (
            <SelectBowler
              key={`bowl-${balls.length}`}
              open
              teamName={inn.bowlingTeam.name}
              players={bowlerOptions}
              onSubmit={(id) => actions.selectBowler(id)}
              onUndo={undoFromDialog}
            />
          )}
          {wicketKind && lineup.strikerId && (
            <WicketDialog
              key={`wkt-${balls.length}-${wicketKind}`}
              kind={wicketKind}
              striker={named(lineup.strikerId)}
              nonStriker={lineup.nonStrikerId ? named(lineup.nonStrikerId) : null}
              fielders={inn.bowlingTeam.playerIds.map(named)}
              onScore={(input) => actions.score(input) && setWicketKind(null)}
              onRetire={(id) => actions.retire(id) && setWicketKind(null)}
              onClose={() => setWicketKind(null)}
            />
          )}
          <SyncConflictDialog
            open={sync.status === "conflict"}
            onKeepLocal={actions.keepLocal}
            onUseServer={actions.useServer}
          />
          <MatchSummary
            open={ended && scorer.ready}
            match={match}
            state={state}
            hasEnded={ended}
            onUndo={handleSummaryUndo}
            undoLabel={legacyEnded ? "Resume" : "Undo"}
          />
        </Card>
      ) : (
        <>
          <MatchSummary open match={match} state={state} hasEnded={ended} />
          <div className="hidden">
            <Tools match={match} scorer={scorer} readOnly />
          </div>
        </>
      )}
    </StatsOpenProvider>
  );
}

export default ScorerLayout;
