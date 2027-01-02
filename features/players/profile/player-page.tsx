import { useState } from "react";

import { Link } from "@tanstack/react-router";

import { CalendarX, UserX } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { usePlayerInsights } from "@/api-hooks/use-player-insights";
import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useRecords } from "@/api-hooks/use-records";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import { ListEmpty } from "@/components/list-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import PlayerMatches from "@/features/players/stats/player-matches";
import { FilterButton, usePeriodFilter } from "@/features/records/period-filter";

import BattingTab from "./batting-tab";
import BowlingTab from "./bowling-tab";
import OverviewTab from "./overview-tab";
import PlayerHero from "./player-hero";
import TabSkeleton from "./profile-skeleton";
import Rivals from "./rivals";

const TABS = ["overview", "batting", "bowling", "rivals"] as const;

/** A player's full profile: who they are up top, then one tab per part of their game. */
function PlayerPage({ playerId }: { playerId: string }) {
  const userRef = useUserRef();
  // In the URL, so coming back from a match lands on the same tab.
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(TABS).withDefault("overview"),
  );
  const [showMatches, setShowMatches] = useState(false);
  const period = usePeriodFilter({ career: true });
  const filter = period.changed ? { ...period.filter, playerId } : undefined;
  const { data, error } = usePlayerStats(playerId, filter);
  const { data: matches = [], isLoading: matchesLoading } =
    usePlayerMatches(playerId, filter);
  const { data: insights } = usePlayerInsights(playerId, filter);
  const { records } = useRecords({ ...period.filter, playerId });
  const record = records?.find((r) => r.id === playerId);
  // No record once loaded means they never touched a ball, not that it's still coming.
  const balls = records && (record ?? { batBalls: [], bowlBalls: [] });
  // Both at once: the header and most tabs need the matches too.
  const ready = !!data && !matchesLoading;
  const search = { user: userRef ?? undefined };

  if (error)
    return (
      <ListEmpty
        icon={UserX}
        title="Couldn't open this player"
        description="They may have been deleted, or the link is wrong."
        action={
          <Link to="/players" search={search} className={buttonVariants()}>
            See all players
          </Link>
        }
      />
    );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      <PlayerHero
        playerId={playerId}
        data={ready ? data : undefined}
        matches={matches}
        // A place among everyone only means something over the same matches.
        records={filter?.matches ? undefined : records}
        onShowMatches={() => setShowMatches(true)}
        filter={<FilterButton {...period} className="h-9 max-w-[75%]" />}
      />
      <Tabs value={tab} onValueChange={(t) => setTab(t)}>
        <TabsList className="flex h-auto w-full justify-start overflow-x-auto overflow-y-hidden rounded-none border-b bg-transparent p-0">
          {TABS.map((t) => (
            <TabsTrigger
              key={t}
              value={t}
              className="h-11 flex-1 rounded-none border-b-2 border-transparent px-2 capitalize focus-visible:ring-inset focus-visible:ring-offset-0 data-[active]:border-primary data-[active]:bg-transparent data-[active]:text-primary data-[active]:shadow-none sm:flex-none sm:px-5"
            >
              {t}
            </TabsTrigger>
          ))}
        </TabsList>
        {!ready ? (
          <TabsContent value={tab} className="mt-4">
            <TabSkeleton tab={tab} playerId={playerId} />
          </TabsContent>
        ) : filter && !matches.length ? (
          <TabsContent value={tab} className="mt-4">
            <ListEmpty
              icon={CalendarX}
              title="No matches then"
              description="They didn't play in that time."
              action={<Button onClick={period.clear}>See all time</Button>}
            />
          </TabsContent>
        ) : (
          <>
            <TabsContent value="overview" className="mt-4">
              <OverviewTab
                playerId={playerId}
                data={data}
                matches={matches}
                matchesLoading={matchesLoading}
                userRef={userRef}
                filter={filter}
                onOpenTab={setTab}
                onShowMatches={() => setShowMatches(true)}
              />
            </TabsContent>
            <TabsContent value="batting" className="mt-4">
              <BattingTab
                playerId={playerId}
                data={data}
                matches={matches}
                balls={balls?.batBalls}
                insights={insights}
              />
            </TabsContent>
            <TabsContent value="bowling" className="mt-4">
              <BowlingTab
                data={data}
                matches={matches}
                balls={balls?.bowlBalls}
                insights={insights}
              />
            </TabsContent>
            <TabsContent value="rivals" className="mt-4">
              <Rivals playerId={playerId} records={records} />
            </TabsContent>
          </>
        )}
      </Tabs>
      <PlayerMatches
        playerId={showMatches ? playerId : undefined}
        filter={filter}
        setPlayerMatchesOpen={(id) => setShowMatches(!!id)}
      />
    </div>
  );
}

export default PlayerPage;
