import { useState } from "react";

import { Award, Flame, Undo2 } from "lucide-react";

import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import {
  inningsLabel,
  resultOf,
  splitOvers,
  sum,
  teamRuns,
  type InningsState,
  type Lineup,
  type MatchState,
} from "@/lib/scoring";
import { track } from "@/lib/analytics";
import { shareUrl } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { MatchExtended } from "@/types";

import AlertNote from "@/components/alert-note";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  BattingCard,
  BowlingCard,
  PartnershipsCard,
} from "@/features/match/player-scores/score";
import ShareMatchButton from "@/features/match/share-match-button";
import FullOverSummary from "@/features/match/stats/full-over-summary";
import OverStats from "@/features/match/stats/over-stats";
import {
  matchAwards,
  matchPerformances,
} from "@/features/match/stats/performance";
import PlayerRivalries from "@/features/match/stats/player-rivalries";
import TeamSelect from "@/features/match/stats/team-select";
import WormChart from "@/features/match/stats/worm-chart";

import AwardCard from "./award-card";
import BothInnings from "./both-innings";
import InningsSummary from "./innings-summary";
import { DETAILS_PAGE, MAIN_SIDE, PAIR } from "./layout";
import LiveNow from "./live-now";
import Milestones from "./milestones";
import MvpList from "./mvp-list";
import Phases from "./phases";
import PlayerDetails from "./player-details";
import Scoreboard from "./scoreboard";
import SectionCard from "./section-card";
import TeamComparison from "./team-comparison";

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
  /** Sync state, for whoever is scoring. */
  status?: React.ReactNode;
}

/** Most wanted first: the result and scores, then deeper numbers. */
const TABS = [
  { id: "summary", label: "Summary" },
  { id: "scorecard", label: "Scorecard" },
  { id: "stats", label: "Stats" },
  { id: "overs", label: "Overs" },
  { id: "players", label: "Players" },
];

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
  const [innings, setInnings] = useState<0 | 1>(
    !hasEnded && state.current === 1 ? 1 : 0,
  );
  const [oversView, setOversView] = useState("overs");
  const [playersView, setPlayersView] = useState("details");
  const [confirmUndo, setConfirmUndo] = useState(false);

  const result = hasEnded ? resultOf(state, hasEnded) : null;
  const awards = result ? matchAwards(match, state, result) : null;
  const performances = awards?.ranking ?? matchPerformances(match, state, null);

  const players = match.teams.flatMap((t) => t.players);
  const names = new Map(players.map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? "Unknown";
  const rosterOf = (inn: InningsState) =>
    match.teams.find((t) => t.id === inn.battingTeam.id)?.players ?? [];

  const [first, second] = state.innings;
  // Leaves room above the tallest bar for its wicket dots.
  const maxOverRuns =
    Math.max(
      0,
      ...state.innings.flatMap((inn) =>
        splitOvers(inn.balls).map((o) => sum(o, teamRuns)),
      ),
    ) + 4;
  const both = { state, selected: innings, onSelect: setInnings };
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
    <div className={DETAILS_PAGE}>
      {(status || onUndo) && (
        <div className="flex items-center justify-end gap-2">
          {status}
          {onUndo && (
            <Button
              variant="outline"
              // Undoing takes a ball off a finished match; resuming only reopens it.
              onClick={() =>
                undoLabel === "Undo" ? setConfirmUndo(true) : onUndo()
              }
              className="h-10 px-3 text-destructive"
            >
              <Undo2 className="mr-1.5 size-4" />
              {undoLabel}
            </Button>
          )}
        </div>
      )}

      {onUndo && (
        <AlertNote
          open={confirmUndo}
          setOpen={setConfirmUndo}
          onConfirm={onUndo}
          content="This removes the last ball and opens the match for scoring again. The result and awards go until it's finished once more."
          noLoading
        />
      )}

      <Scoreboard
        match={match}
        state={state}
        result={result}
        onSuperOver={onSuperOver}
        share={
          <ShareMatchButton
            matchId={match.id}
            matchName={match.name}
            ownerRef={ownerRef}
            result={result?.text}
            className="-mr-2"
          />
        }
      />

      <Tabs
        defaultValue="summary"
        onValueChange={(tab) => track("match_tab_viewed", { tab: String(tab) })}
      >
        <TabsList className="sticky top-0 z-20 flex h-auto w-full justify-start overflow-x-auto overflow-y-hidden rounded-none border-b bg-background p-0">
          {TABS.map((t) => (
            <TabsTrigger
              key={t.id}
              value={t.id}
              className="h-11 flex-1 rounded-none border-b-2 border-transparent px-2 focus-visible:ring-inset focus-visible:ring-offset-0 data-[active]:border-primary data-[active]:bg-transparent data-[active]:text-primary data-[active]:shadow-none sm:flex-none sm:px-5"
            >
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="summary" className="mt-4 space-y-4">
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
              <div className="min-w-0 space-y-4">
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
        </TabsContent>

        <TabsContent value="scorecard" className="mt-4 space-y-4">
          <BothInnings {...both}>
            {(inn) => (
              <>
                <BattingCard
                  innings={inn}
                  nameOf={nameOf}
                  players={rosterOf(inn)}
                />
                <BowlingCard innings={inn} nameOf={nameOf} />
                <PartnershipsCard innings={inn} nameOf={nameOf} />
              </>
            )}
          </BothInnings>
          {state.superOvers.map((pair) => (
            <div key={pair[0].index} className={PAIR}>
              {pair.map((inn) => (
                <SectionCard
                  key={inn.index}
                  title={`${inn.battingTeam.name} · ${inningsLabel(inn)}`}
                  aside={
                    <span className="font-semibold">
                      {inn.balls.length
                        ? `${inn.runs}/${inn.wickets}`
                        : "Yet to bat"}
                    </span>
                  }
                >
                  {inn.balls.length > 0 && (
                    <>
                      <BattingCard
                        innings={inn}
                        nameOf={nameOf}
                        players={rosterOf(inn)}
                      />
                      <BowlingCard innings={inn} nameOf={nameOf} />
                    </>
                  )}
                </SectionCard>
              ))}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="stats" className="mt-4 space-y-4">
          <div className={PAIR}>
            <TeamComparison state={state} />
            <Phases state={state} overs={match.overs} />
          </div>
          <SectionCard
            title="Worm"
            aside={
              <span className="text-muted-foreground">Dots mark wickets</span>
            }
          >
            {first.balls.length ? (
              <WormChart
                innings={[first.balls, second.balls]}
                teams={[first.battingTeam, second.battingTeam]}
                totalOvers={match.overs}
              />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                No balls bowled yet
              </p>
            )}
          </SectionCard>
          <h2 className="pt-2 font-semibold">Runs per over</h2>
          <BothInnings {...both}>
            {(inn) => (
              <OverStats
                balls={inn.balls}
                totalOvers={match.overs}
                runRate={inn.runRate}
                maxRuns={maxOverRuns}
              />
            )}
          </BothInnings>
        </TabsContent>

        <TabsContent value="overs" className="mt-4 space-y-4">
          <TeamSelect
            stretch
            className="sm:w-72"
            value={oversView}
            onChange={setOversView}
            options={[
              { id: "overs", name: "Overs" },
              { id: "details", name: "Ball by ball" },
            ]}
          />
          <BothInnings {...both} card={false}>
            {(inn) => (
              <FullOverSummary
                balls={inn.balls}
                showDetails={oversView === "details"}
                nameOf={nameOf}
                inningsOver={hasEnded || inn.isComplete}
                className="max-w-none px-0"
                chase={
                  inn.index === 1
                    ? {
                        target: first.runs + 1,
                        maxBalls: inn.maxBalls,
                        maxWickets: inn.maxWickets,
                        chasingTeamName: inn.battingTeam.name,
                        firstInnings: {
                          teamName: first.battingTeam.name,
                          balls: first.balls,
                        },
                      }
                    : null
                }
              />
            )}
          </BothInnings>
        </TabsContent>

        <TabsContent value="players" className="mt-4 space-y-4">
          <TeamSelect
            stretch
            className="sm:w-72"
            value={playersView}
            onChange={setPlayersView}
            options={[
              { id: "details", name: "Details" },
              { id: "rivalries", name: "Rivalries" },
            ]}
          />
          {playersView === "details" ? (
            <BothInnings {...both}>
              {(inn) => <PlayerDetails innings={inn} nameOf={nameOf} />}
            </BothInnings>
          ) : (
            <BothInnings {...both} card={false}>
              {(inn) => (
                <PlayerRivalries
                  balls={inn.balls}
                  nameOf={nameOf}
                  shareUrl={shareUrl(`/match/${match.id}`, ownerRef)}
                  className="max-w-none px-0"
                />
              )}
            </BothInnings>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default MatchDetails;
