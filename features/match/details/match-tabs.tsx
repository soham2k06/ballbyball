import { useEffect, useState, type ReactNode } from "react";

import { track } from "@/lib/analytics";
import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import { inningsLabel, splitOvers, sum, teamRuns, type InningsState, type MatchState } from "@/lib/scoring";
import { shareUrl } from "@/lib/share";
import type { MatchExtended } from "@/types";

import TabBar from "@/components/tab-bar";
import { Tabs, TabsContent } from "@/components/ui/tabs";

import MatchHeader from "@/features/match/match-header";
import { BattingCard, BowlingCard, FallOfWickets, PartnershipsCard } from "@/features/match/player-scores/score";
import FullOverSummary from "@/features/match/stats/full-over-summary";
import OverStats from "@/features/match/stats/over-stats";
import PlayerRivalries from "@/features/match/stats/player-rivalries";
import TeamSelect from "@/features/match/stats/team-select";
import WormChart from "@/features/match/stats/worm-chart";
import { PlayerProfileProvider } from "@/features/players/profile/player-profile";

import BothInnings from "./both-innings";
import { MATCH_PAGE, PAIR } from "./layout";
import Phases from "./phases";
import PlayerDetails from "./player-details";
import SectionCard from "./section-card";
import TeamComparison from "./team-comparison";

const TABS = [
  { id: "scorecard", label: "Scorecard" },
  { id: "overs", label: "Overs" },
  { id: "stats", label: "Stats" },
  { id: "players", label: "Players" },
];

interface MatchTabsProps {
  match: MatchExtended;
  state: MatchState;
  hasEnded: boolean;
  /** Name of the first tab, whose content is `children`. */
  first: string;
  children: ReactNode;
  /** Buttons beside the match's name. */
  actions?: ReactNode;
  /** Kept at the bottom of the screen on the first tab, e.g. the scoring pad. */
  footer?: ReactNode;
}

/** The match page: a header with tabs that stays in view, and the same deeper tabs whether it's being scored or is over. */
function MatchTabs({ match, state, hasEnded, first: firstTab, children, actions, footer }: MatchTabsProps) {
  const ownerRef = useOwnerRef();
  const [tab, setTab] = useState("main");
  const [innings, setInnings] = useState<0 | 1>(!hasEnded && state.current === 1 ? 1 : 0);
  const [oversView, setOversView] = useState("overs");
  const [playersView, setPlayersView] = useState("details");

  // Follow the innings being played while the match is scored.
  useEffect(() => {
    if (!hasEnded && state.current < 2) setInnings(state.current as 0 | 1);
  }, [state.current, hasEnded]);

  const names = new Map(match.teams.flatMap((t) => t.players).map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? "Unknown";
  const rosterOf = (inn: InningsState) => match.teams.find((t) => t.id === inn.battingTeam.id)?.players ?? [];

  const [first, second] = state.innings;
  // Leaves room above the tallest bar for its wicket dots.
  const maxOverRuns =
    Math.max(0, ...state.innings.flatMap((inn) => splitOvers(inn.balls).map((o) => sum(o, teamRuns)))) + 4;
  const both = { state, selected: innings, onSelect: setInnings };

  return (
    <PlayerProfileProvider>
      <Tabs
        value={tab}
        onValueChange={(next) => {
          setTab(String(next));
          // Every tab starts at its top, rather than as far down as the last one was read.
          window.scrollTo(0, 0);
          track("match_tab_viewed", { tab: next === "main" ? firstTab.toLowerCase() : String(next) });
        }}
        className="flex min-h-dvh flex-col bg-page"
      >
        <MatchHeader title={match.name} actions={actions}>
          <TabBar tabs={[{ id: "main", label: firstTab }, ...TABS]} />
        </MatchHeader>

        <TabsContent value="main" className="mt-0 flex flex-1 flex-col">
          <div className={MATCH_PAGE}>{children}</div>
          {footer}
        </TabsContent>
        <TabsContent value="scorecard" className={`${MATCH_PAGE} mt-0 space-y-3`}>
          <BothInnings {...both} card={false}>
            {(inn) => (
              <>
                <div className="bleed surface overflow-hidden">
                  <BattingCard innings={inn} nameOf={nameOf} players={rosterOf(inn)} />
                </div>
                <div className="bleed surface overflow-hidden">
                  <BowlingCard innings={inn} nameOf={nameOf} />
                </div>
                <FallOfWickets innings={inn} nameOf={nameOf} />
                <PartnershipsCard innings={inn} nameOf={nameOf} />
              </>
            )}
          </BothInnings>
          {state.superOvers.map((pair) => (
            <div key={pair[0].index} className={PAIR}>
              {pair.map((inn) => (
                <div key={inn.index} className="min-w-0 space-y-3">
                  <SectionCard
                    title={`${inn.battingTeam.name} · ${inningsLabel(inn)}`}
                    aside={
                      <span className="font-semibold">
                        {inn.balls.length ? `${inn.runs}/${inn.wickets}` : "Yet to bat"}
                      </span>
                    }
                  >
                    {inn.balls.length > 0 && (
                      <>
                        <BattingCard innings={inn} nameOf={nameOf} players={rosterOf(inn)} />
                        <div className="border-t">
                          <BowlingCard innings={inn} nameOf={nameOf} />
                        </div>
                      </>
                    )}
                  </SectionCard>
                  <FallOfWickets innings={inn} nameOf={nameOf} />
                </div>
              ))}
            </div>
          ))}
        </TabsContent>

        <TabsContent value="stats" className={`${MATCH_PAGE} mt-0 space-y-3`}>
          <div className={PAIR}>
            <TeamComparison state={state} />
            <Phases state={state} overs={match.overs} />
          </div>
          <SectionCard title="Worm" aside={<span className="text-muted-foreground">Dots mark wickets</span>}>
            {first.balls.length ? (
              <WormChart
                innings={[first.balls, second.balls]}
                teams={[first.battingTeam, second.battingTeam]}
                totalOvers={match.overs}
              />
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">No balls bowled yet</p>
            )}
          </SectionCard>
          <h2 className="pt-1 text-sm font-semibold">Runs per over</h2>
          <BothInnings {...both}>
            {(inn) => (
              <OverStats balls={inn.balls} totalOvers={match.overs} runRate={inn.runRate} maxRuns={maxOverRuns} />
            )}
          </BothInnings>
        </TabsContent>

        <TabsContent value="overs" className={`${MATCH_PAGE} mt-0 space-y-3`}>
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

        <TabsContent value="players" className={`${MATCH_PAGE} mt-0 space-y-3`}>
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
            <BothInnings {...both} card={false}>
              {(inn) => <PlayerDetails innings={inn} nameOf={nameOf} />}
            </BothInnings>
          ) : (
            <BothInnings {...both} card={false}>
              {(inn) => (
                <PlayerRivalries
                  balls={inn.balls}
                  nameOf={nameOf}
                  shareUrl={shareUrl(`/match/${match.id}`, ownerRef)}
                />
              )}
            </BothInnings>
          )}
        </TabsContent>
      </Tabs>
    </PlayerProfileProvider>
  );
}

export default MatchTabs;
