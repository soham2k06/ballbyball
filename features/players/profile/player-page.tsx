import { useState } from "react";

import { Link } from "@tanstack/react-router";

import { UserX } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { usePlayerInsights } from "@/api-hooks/use-player-insights";
import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useRecords } from "@/api-hooks/use-records";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import { ListEmpty } from "@/components/list-page";
import { buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import PlayerMatches from "@/features/players/stats/player-matches";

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
  const { data, error } = usePlayerStats(playerId);
  const { data: matches = [], isLoading: matchesLoading } =
    usePlayerMatches(playerId);
  const { data: insights } = usePlayerInsights(playerId);
  const { records } = useRecords({ matches: "all", date: null });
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
        records={records}
        onShowMatches={() => setShowMatches(true)}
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
        ) : (
          <>
            <TabsContent value="overview" className="mt-4">
              <OverviewTab
                playerId={playerId}
                data={data}
                matches={matches}
                matchesLoading={matchesLoading}
                userRef={userRef}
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
        setPlayerMatchesOpen={(id) => setShowMatches(!!id)}
      />
    </div>
  );
}

export default PlayerPage;
