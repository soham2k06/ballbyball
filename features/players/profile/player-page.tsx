import { useState } from "react";

import { Link } from "@tanstack/react-router";

import { UserX } from "lucide-react";
import { parseAsStringLiteral, useQueryState } from "nuqs";

import { usePlayerInsights } from "@/api-hooks/use-player-insights";
import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useRecords } from "@/api-hooks/use-records";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import type { PlayerMatches } from "@/types";

import { ListEmpty } from "@/components/list-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import SectionCard from "@/features/match/details/section-card";
import { MatchList } from "@/features/players/stats/player-matches";

import BattingTab from "./batting-tab";
import BowlingTab from "./bowling-tab";
import OverviewTab from "./overview-tab";
import PlayerHero from "./player-hero";
import TabSkeleton from "./profile-skeleton";
import Rivals from "./rivals";

const TABS = ["overview", "batting", "bowling", "matches", "rivals"] as const;

/** Shown at a time in the Matches tab. */
const PAGE = 20;

function MatchesTab({
  matches,
  isLoading,
  userRef,
}: {
  matches: PlayerMatches[];
  isLoading: boolean;
  userRef: string | null;
}) {
  const [shown, setShown] = useState(PAGE);
  return (
    <SectionCard title="All matches">
      <MatchList
        data={matches.slice(0, shown)}
        isFetching={isLoading}
        userRef={userRef}
      />
      {matches.length > shown && (
        <div className="border-t">
          <Button
            variant="ghost"
            className="h-11 w-full rounded-none text-primary"
            onClick={() => setShown((n) => n + PAGE)}
          >
            Show more
          </Button>
        </div>
      )}
    </SectionCard>
  );
}

/** A player's full profile: who they are up top, then one tab per part of their game. */
function PlayerPage({ playerId }: { playerId: string }) {
  const userRef = useUserRef();
  // In the URL, so coming back from a match lands on the same tab.
  const [tab, setTab] = useQueryState(
    "tab",
    parseAsStringLiteral(TABS).withDefault("overview"),
  );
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
            <TabsContent value="matches" className="mt-4">
              <MatchesTab
                matches={matches}
                isLoading={matchesLoading}
                userRef={userRef}
              />
            </TabsContent>
            <TabsContent value="rivals" className="mt-4">
              <Rivals playerId={playerId} records={records} />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}

export default PlayerPage;
