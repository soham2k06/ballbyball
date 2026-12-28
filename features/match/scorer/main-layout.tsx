import { useEffect, useMemo, useRef, useState } from "react";

import { Undo2 } from "lucide-react";
import { toast } from "sonner";

import { useMatchRivalries } from "@/api-hooks/use-match-rivalries";
import { useRecords } from "@/api-hooks/use-records";
import { StatsOpenProvider } from "@/contexts/stats-open-context";
import { track } from "@/lib/analytics";
import { useScorer } from "@/lib/hooks/use-scorer";
import {
  allTimeBests,
  battingLine,
  bowlingLine,
  canStartSuperOver,
  currentOver,
  inningsAt,
  inningsLabel,
  isChasing,
  matchBalls,
  isRetirement,
  keyBattles,
  lastOverBowler,
  matchupNote,
  minOversFor,
  oversStr,
  projectedScores,
  scoreAtStage,
  splitOvers,
  WICKET_KINDS,
  WICKET_META,
  withMatch,
  type WicketKind,
} from "@/lib/scoring";
import type { MatchExtended, PlayerSimplified } from "@/types";

import { SelectBatsman, SelectBowler, type PlayerOption } from "@/features/match/players-selection";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import MatchDetails from "../details/match-details";
import BatsmanScores from "../player-scores/batsman";
import BowlerScores from "../player-scores/bowler";
import ScoreButtons from "../score-buttons";
import LineupDialogs, { type LineupEdit } from "../stats/lineup-dialogs";
import Tools from "../stats/tools";

import { PlayerProfileProvider } from "@/features/players/profile/player-profile";

import ChangeOversDialog from "./change-overs-dialog";
import DangerActions from "./danger-actions";
import KeyBattles from "./key-battles";
import { useMilestoneToasts } from "./milestone-toasts";
import ScoreDisplay, { ProjectionNote, ScoreStrip, StageNote, ThisOver } from "./score-display";
import { SyncConflictDialog, SyncStatus } from "./sync-status";
import WicketDialog from "./wicket-dialog";
import { CapsProvider, useCapHolders } from "@/contexts/caps-context";

function ScorerLayout({ match, userRef, readOnly }: { match: MatchExtended; userRef: string | null; readOnly: boolean }) {
  const scorer = useScorer(match, readOnly, userRef);
  const { state, innings: inn, data, pending: pend, actions, sync } = scorer;
  const { balls, lineup } = data;

  // Matches marked finished by the old app before reaching a natural result
  // stay finished until the scorer explicitly resumes them.
  const [legacyEnded, setLegacyEnded] = useState(() => match.hasEnded && !state.isOver);
  const ended = state.isOver || legacyEnded;
  const [wicketKind, setWicketKind] = useState<WicketKind | null>(null);
  const [lineupEdit, setLineupEdit] = useState<LineupEdit | null>(null);
  const [changingOvers, setChangingOvers] = useState(false);

  const players = useMemo(
    () => new Map<string, PlayerSimplified>(match.teams.flatMap((t) => t.players).map((p) => [p.id, p])),
    [match.teams],
  );
  const named = (id: string): PlayerSimplified => players.get(id) ?? { id, name: "Unknown" };

  // Worked out once here: the badges show them and the toasts announce changes.
  // Super overs don't count in player stats.
  const statBalls = useMemo(() => matchBalls(balls), [balls]);
  const caps = useCapHolders({ matchId: match.id, balls: statBalls });
  const { records } = useRecords({ matches: "all", date: null });
  const bests = useMemo(() => (records ? allTimeBests(records, match.id) : null), [records, match.id]);
  useMilestoneToasts({ match, scorer, caps, bests, enabled: !readOnly, nameOf: (id) => named(id).name });

  // All-time head-to-heads, topped up with this match's balls.
  const history = useMatchRivalries(match, !readOnly);
  const pairs = useMemo(() => (history ? withMatch(history, statBalls) : []), [history, statBalls]);
  const [hiddenBattles, setHiddenBattles] = useState<number[]>([]);

  useEffect(() => {
    track("match_opened", {
      match_id: match.id,
      mode: readOnly ? "view" : "score",
      status: ended ? "finished" : balls.length ? "live" : "not_started",
      overs: match.overs,
    });
  }, [match.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const inConflict = sync.status === "conflict";
  useEffect(() => {
    if (inConflict)
      track("sync_conflict_shown", { match_id: match.id, pending_balls: sync.pendingBalls });
  }, [inConflict]); // eslint-disable-line react-hooks/exhaustive-deps

  // Announce innings / match completion when it happens (not on load).
  const prev = useRef({ current: state.current, isOver: state.isOver, ready: scorer.ready });
  useEffect(() => {
    const p = prev.current;
    if (p.ready && scorer.ready && !readOnly) {
      // The match page replaces the scorer, so start it from the top.
      if (state.isOver !== p.isOver) window.scrollTo(0, 0);
      if (state.isOver && !p.isOver)
        toast.info(canStartSuperOver(state) ? "It's a tie! Play a super over to decide it." : "Match finished!");
      else if (state.current > p.current && state.current % 2 === 1)
        toast.info(`Innings over! ${inn.battingTeam.name} need ${state.target} to win${state.current > 1 ? " the super over" : ""}`);
      else if (state.current > p.current) toast.info(`Super over! ${inn.battingTeam.name} bat first`);
    }
    prev.current = { current: state.current, isOver: state.isOver, ready: scorer.ready };
  }, [state.current, state.isOver, state.target, scorer.ready, readOnly]); // eslint-disable-line react-hooks/exhaustive-deps

  const canAct = scorer.ready && !readOnly && !ended && sync.status !== "conflict";
  const overBalls = currentOver(inn.balls);
  const canUndo = scorer.ready && !readOnly && sync.status !== "conflict" && balls.length > 0;

  // ---------------------------------------------------------------- dialogs

  const retiredIds = new Set(
    inn.balls.filter(isRetirement).map((b) => b.wicket!.playerOutId),
  );
  const batsmanOptions: PlayerOption[] = inn.battingTeam.playerIds.map((id) => {
    const out = inn.outIds.includes(id);
    const batting = id === lineup.strikerId || id === lineup.nonStrikerId;
    // A player on both teams who is bowling right now; picking them ends their spell.
    const bowling = !out && !batting && id === lineup.bowlerId;
    const line = battingLine(inn.balls, id);
    return {
      ...named(id),
      disabled: out || batting,
      note: out ? "Out" : batting ? "Batting" : bowling ? "Bowling" : retiredIds.has(id) ? "Retired" : undefined,
      warn: bowling,
      detail: line.balls || line.runs || out ? `${line.runs} (${line.balls})` : undefined,
    };
  });
  const lastBowler = lastOverBowler(state);
  const bowlerOptions: PlayerOption[] = inn.bowlingTeam.playerIds.map((id) => {
    const line = bowlingLine(inn.balls, id);
    const batting = id === lineup.strikerId || id === lineup.nonStrikerId;
    const matchup = matchupNote(
      id,
      [lineup.strikerId, lineup.nonStrikerId].filter((x): x is string => !!x),
      pairs,
      (pid) => named(pid).name,
    );
    return {
      ...named(id),
      insight: matchup ? { text: matchup.text, tone: matchup.tone === "bowler" ? "good" : "bad" } : undefined,
      disabled: batting,
      note: batting ? "Batting" : id === lastBowler ? "Bowled last over" : undefined,
      warn: !batting && id === lastBowler,
      detail: line.balls
        ? `${oversStr(line.balls)} overs · ${line.runs} runs · ${line.wickets} wicket${line.wickets === 1 ? "" : "s"}`
        : undefined,
    };
  });
  const nextOver = Math.floor(inn.legalBalls / 6) + 1;

  const battles =
    canAct && inn.balls.length === 0 && !hiddenBattles.includes(state.current)
      ? keyBattles(inn.battingTeam.playerIds, inn.bowlingTeam.playerIds, pairs, (id) => named(id).name)
      : [];

  const needBatsmen = canAct && !wicketKind && pend.batsmenNeeded > 0;
  const needBowler = canAct && !wicketKind && !needBatsmen && pend.bowlerNeeded;
  const positions =
    !lineup.strikerId && !lineup.nonStrikerId
      ? ["Striker", "Non-striker"]
      : !lineup.strikerId
        ? ["Striker"]
        : ["Non-striker"];
  const chase =
    isChasing(state) && state.target !== null
      ? {
          target: state.target,
          runsNeeded: state.target - inn.runs,
          ballsRemaining: inn.maxBalls - inn.legalBalls,
        }
      : null;
  const projections = state.current === 0 && !ended ? projectedScores(inn) : null;
  // The innings being chased: the match's first, or the super over's.
  const chased = chase ? inningsAt(state, state.current - 1)! : null;
  const stage = chased ? scoreAtStage(chased.balls, inn.legalBalls) : null;
  const scoreNote = projections ? (
    <ProjectionNote projections={projections} />
  ) : stage ? (
    <StageNote team={chased!.battingTeam.name} runs={stage.runs} wickets={stage.wickets} current={inn.runs} />
  ) : null;
  // The pickers cover the score, which is what people want to see after an over or a wicket.
  const pickerSummary =
    inn.balls.length > 0 || chase ? (
      <ScoreStrip
        runs={inn.runs}
        wickets={inn.wickets}
        totalBalls={inn.legalBalls}
        maxBalls={inn.maxBalls}
        runRate={inn.runRate}
        chase={chase}
        lastOver={splitOvers(inn.balls).at(-1) ?? []}
      />
    ) : null;
  const undoFromDialog = balls.length ? () => actions.undo() : undefined;

  // ---------------------------------------------------------------- handlers

  function handleWicket(kind: WicketKind) {
    if (!lineup.strikerId) return;
    if (kind === "RETIRED_HURT") {
      if (lineup.nonStrikerId) setWicketKind(kind);
      else actions.retire(lineup.strikerId);
      return;
    }
    // Hit wicket asks whether it was off a wide.
    if (WICKET_META[kind].needsFielder || kind === "HIT_WICKET") setWicketKind(kind);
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
    <CapsProvider caps={caps}>
    <StatsOpenProvider>
      {readOnly || ended ? (
        <PlayerProfileProvider>
        <MatchDetails
          match={match}
          state={state}
          lineup={lineup}
          hasEnded={ended}
          status={!readOnly && <SyncStatus sync={sync} onRetry={actions.retrySync} />}
          onUndo={!readOnly && (legacyEnded || canUndo) ? handleSummaryUndo : undefined}
          undoLabel={legacyEnded ? "Resume" : "Undo"}
          onSuperOver={
            !readOnly && scorer.ready && !legacyEnded && sync.status !== "conflict" && canStartSuperOver(state)
              ? actions.startSuperOver
              : undefined
          }
        />
        </PlayerProfileProvider>
      ) : (
        <Card className="flex flex-col gap-2 max-sm:w-full max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none sm:w-[26rem] sm:p-4">
          <header className="flex items-center justify-between gap-2">
            <SyncStatus sync={sync} onRetry={actions.retrySync} />
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="h-9 gap-1.5"
                disabled={!canUndo}
                onClick={() => actions.undo()}
              >
                <Undo2 className="size-4" />
                Undo
              </Button>
              <DangerActions
                backLink="/matches"
                handleRestart={handleRestart}
                handleUndo={actions.undo}
                onChangeOvers={
                  scorer.ready && sync.status !== "conflict" && state.current < 2 ? () => setChangingOvers(true) : undefined
                }
              />
            </div>
          </header>

          <ScoreDisplay
            teamName={inn.battingTeam.name}
            label={inningsLabel(inn)}
            runs={inn.runs}
            wickets={inn.wickets}
            totalBalls={inn.legalBalls}
            maxBalls={inn.maxBalls}
            runRate={inn.runRate}
            chase={chase}
            note={scoreNote}
          >
            <ThisOver balls={overBalls} />
          </ScoreDisplay>

          <div className="divide-y rounded-2xl border bg-card">
            <BatsmanScores
              players={inn.battingTeam.playerIds.map(named)}
              lineup={lineup}
              balls={inn.balls}
              onSelect={canAct && !needBatsmen ? () => setLineupEdit("batsmen") : undefined}
            />
            <BowlerScores
              player={lineup.bowlerId ? named(lineup.bowlerId) : undefined}
              balls={inn.balls}
              onSelect={canAct && !needBowler ? () => setLineupEdit("bowler") : undefined}
            />
          </div>

          <ScoreButtons
            onScore={(input) => actions.score(input)}
            onWicket={handleWicket}
            wicketKinds={WICKET_KINDS}
            onSwapStrike={actions.swapStrike}
            disabled={!canAct || !pend.canScore}
          />

          {battles.length > 0 && (
            <KeyBattles
              battles={battles}
              battingTeam={inn.battingTeam.name}
              bowlingTeam={inn.bowlingTeam.name}
              onDismiss={() => setHiddenBattles((h) => [...h, state.current])}
            />
          )}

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
              summary={pickerSummary}
            />
          )}
          {needBowler && (
            <SelectBowler
              key={`bowl-${balls.length}`}
              open
              teamName={inn.bowlingTeam.name}
              subtitle={`Over ${nextOver}`}
              players={bowlerOptions}
              onSubmit={(id) => actions.selectBowler(id)}
              onUndo={undoFromDialog}
              summary={pickerSummary}
            />
          )}
          {wicketKind && lineup.strikerId && (
            <WicketDialog
              key={`wkt-${balls.length}-${wicketKind}`}
              kind={wicketKind}
              striker={named(lineup.strikerId)}
              nonStriker={lineup.nonStrikerId ? named(lineup.nonStrikerId) : null}
              fielders={inn.bowlingTeam.playerIds
                .filter((id) => id !== lineup.strikerId && id !== lineup.nonStrikerId)
                .map(named)}
              onScore={(input) => actions.score(input) && setWicketKind(null)}
              onRetire={(id) => actions.retire(id) && setWicketKind(null)}
              onClose={() => setWicketKind(null)}
            />
          )}
          {canAct && (
            <LineupDialogs
              editing={lineupEdit}
              scorer={scorer}
              nameOf={(id) => named(id).name}
              onClose={() => setLineupEdit(null)}
            />
          )}
        </Card>
      )}

      {/* Outside the scorer card: these can finish the match, or be needed after it has. */}
      {changingOvers && (
        <ChangeOversDialog
          matchId={match.id}
          overs={match.overs}
          minOvers={minOversFor(balls)}
          onClose={() => setChangingOvers(false)}
        />
      )}
      <SyncConflictDialog
        open={sync.status === "conflict"}
        onKeepLocal={actions.keepLocal}
        onUseServer={actions.useServer}
      />
    </StatsOpenProvider>
    </CapsProvider>
  );
}

export default ScorerLayout;
