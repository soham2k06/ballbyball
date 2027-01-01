import { useEffect, useState } from "react";

import { ArrowLeftRight, Swords } from "lucide-react";
import { useQueryState } from "nuqs";

import { useRivalries } from "@/api-hooks/use-rivalries";
import { track } from "@/lib/analytics";
import { usePlayers } from "@/lib/hooks";
import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import { shareUrl } from "@/lib/share";
import { cn } from "@/lib/utils";
import type { RivalriesResult } from "@/types";

import { ListEmpty, NoResults, SearchInput } from "@/components/list-page";
import TabBar from "@/components/tab-bar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent } from "@/components/ui/tabs";

import { ALL_TIME, FilterButton, FilterChip, filterLabel, usePeriodFilter } from "@/features/records/period-filter";

import Compare from "./compare";
import PlayerPicker from "./player-picker";
import RivalryCard from "./rivalry-card";
import { playerRef, usePlayerParam } from "./use-player-param";
import { segmentClass, segmentsClass } from "@/components/ui/segments";

const TABS = [
  { id: "player", label: "One player" },
  { id: "h2h", label: "Head to head" },
  { id: "all", label: "All" },
  { id: "compare", label: "Compare" },
];
const GRID = "grid gap-3 md:grid-cols-2 xl:grid-cols-3";
const PAGE = 30;

const keyOf = (r: RivalriesResult) => `${r.batsmanId}-${r.bowlerId}`;

/** Players against each other: batter against bowler, or two careers side by side. */
function Versus() {
  const [tabParam, setTab] = useQueryState("tab");
  const ownerRef = useOwnerRef();
  const period = usePeriodFilter();
  const { filter } = period;
  const { players, isFetched } = usePlayers();
  const { rivalries = [], isLoading } = useRivalries(filter);

  // Short keys and player codes keep shared links readable: ?bat=x7k&bowl=m2p
  const [player, setPlayer, playerPending] = usePlayerParam("p", "player", players, isFetched);
  const [batter, setBatter, batterPending] = usePlayerParam("bat", "batsman", players, isFetched);
  const [bowler, setBowler, bowlerPending] = usePlayerParam("bowl", "bowler", players, isFetched);
  const [role, setRole] = useQueryState("role");
  const loading = isLoading || !isFetched || playerPending || batterPending || bowlerPending;

  // A link to a head-to-head opens on it without having to name the tab.
  const tab = TABS.some((t) => t.id === tabParam) ? tabParam! : batter || bowler ? "h2h" : "player";

  const picked = Object.entries({ player, batsman: batter, bowler, all: tab === "all" })
    .filter(([, v]) => v)
    .map(([k]) => k)
    .join();
  useEffect(() => {
    if (!loading && picked) track("rivalries_searched", { by: picked.split(","), filtered_by_date: !!filter.date });
  }, [loading, picked, player, batter, bowler, filter.date]);

  const scope = filterLabel(filter);
  const card = (r: RivalriesResult) => (
    <RivalryCard
      key={keyOf(r)}
      rivalry={r}
      shareUrl={shareUrl("/versus", ownerRef, {
        bat: playerRef(players, r.batsmanId),
        bowl: playerRef(players, r.bowlerId),
        // Spelled out, as the owner can change what a link without dates shows.
        date: filter.date ?? ALL_TIME,
        matches: filter.matches,
      })}
      scope={scope ? scope[0].toUpperCase() + scope.slice(1) : "All-time"}
    />
  );

  // Opens on the biggest rivalry, so there's something to see before anything is picked.
  const shown = player ?? rivalries[0]?.batsmanId ?? null;
  const bowling = role === "bowling";
  const theirs = rivalries.filter((r) => (bowling ? r.bowlerId : r.batsmanId) === shown);
  const biggest = rivalries.find(
    (r) => (!batter || r.batsmanId === batter) && (!bowler || r.bowlerId === bowler),
  );
  const bat = batter ?? biggest?.batsmanId ?? null;
  const bowl = bowler ?? biggest?.bowlerId ?? null;
  const duel = rivalries.find((r) => r.batsmanId === bat && r.bowlerId === bowl);
  function pickPair(nextBat: string | null, nextBowl: string | null) {
    setBatter(nextBat);
    setBowler(nextBowl);
  }

  const none = (
    <ListEmpty
      icon={Swords}
      title={scope ? "No match-ups then" : "No match-ups yet"}
      description={
        scope ? "Nobody faced anyone in those matches. Try a wider filter." : "They build up as you score matches."
      }
      action={filter.date && <Button onClick={() => period.setFilter({ date: null })}>See all time</Button>}
    />
  );
  const skeletons = (n: number) => (
    <div className={GRID} aria-busy aria-label="Loading">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} className="bleed h-[236px] rounded-none sm:rounded-2xl" />
      ))}
    </div>
  );

  return (
    <Tabs
      value={tab}
      onValueChange={(next) => {
        // Named in full: with a batter in the link, leaving it out would mean "Head to head".
        setTab(String(next));
        track("versus_tab_viewed", { tab: String(next) });
      }}
    >
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Versus</h1>
        <FilterButton {...period} />
      </div>
      <div className="bleed mb-3 mt-2 border-b">
        <TabBar tabs={TABS} />
      </div>
      <FilterChip {...period} />

      <TabsContent value="player" className="mt-0 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <PlayerPicker label="Player" players={players} picked={shown} onPick={setPlayer} className="sm:max-w-xs" />
          <div className={cn(segmentsClass, "grid-cols-2 sm:w-64")}>
            {[
              { label: "Batting", value: null },
              { label: "Bowling", value: "bowling" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                aria-pressed={bowling === !!o.value}
                onClick={() => setRole(o.value)}
                className={segmentClass(bowling === !!o.value)}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        {loading ? (
          skeletons(6)
        ) : !rivalries.length ? (
          none
        ) : theirs.length ? (
          // Starts over at the first page for someone else.
          <MoreCards key={`${shown}-${role}`} rivalries={theirs} card={card} />
        ) : (
          <ListEmpty
            icon={Swords}
            title="No match-ups here"
            description={bowling ? "They haven't bowled to anyone in these matches." : "They haven't batted in these matches."}
          />
        )}
      </TabsContent>

      <TabsContent value="h2h" className="mx-auto mt-0 max-w-2xl space-y-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1">
          <PlayerPicker
            label="Batter"
            color="blue"
            players={players.filter((p) => p.id !== bowl)}
            picked={bat}
            onPick={(id) => pickPair(id, bowl)}
          />
          <Button
            variant="ghost"
            size="icon"
            disabled={!bat && !bowl}
            onClick={() => pickPair(bowl, bat)}
            aria-label="Swap batter and bowler"
          >
            <ArrowLeftRight className="size-4" />
          </Button>
          <PlayerPicker
            label="Bowler"
            color="amber"
            players={players.filter((p) => p.id !== bat)}
            picked={bowl}
            onPick={(id) => pickPair(bat, id)}
          />
        </div>
        {loading ? (
          <Skeleton className="bleed h-[236px] rounded-none sm:rounded-2xl" />
        ) : duel ? (
          card(duel)
        ) : bat && bowl ? (
          <ListEmpty
            icon={Swords}
            title="They haven't met"
            description={`This bowler hasn't bowled to this batter ${scope ? "in those matches" : "yet"}.`}
          />
        ) : rivalries.length ? (
          <ListEmpty
            icon={Swords}
            title="Pick a batter and a bowler"
            description="Every ball between them, added up."
          />
        ) : (
          none
        )}
      </TabsContent>

      <TabsContent value="all" className="mt-0">
        {loading ? skeletons(9) : rivalries.length ? <AllRivalries rivalries={rivalries} card={card} /> : none}
      </TabsContent>

      <TabsContent value="compare" className="mt-0">
        <Compare filter={filter} />
      </TabsContent>
    </Tabs>
  );
}

interface CardsProps {
  rivalries: RivalriesResult[];
  card: (rivalry: RivalriesResult) => React.ReactNode;
}

/** A page of cards at a time, since there can be hundreds. */
function MoreCards({ rivalries, card }: CardsProps) {
  const [limit, setLimit] = useState(PAGE);
  return (
    <>
      <div className={GRID}>{rivalries.slice(0, limit).map(card)}</div>
      {rivalries.length > limit && (
        <Button variant="outline" className="mt-3 w-full" onClick={() => setLimit((n) => n + PAGE)}>
          Show more
        </Button>
      )}
    </>
  );
}

function AllRivalries({ rivalries, card }: CardsProps) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const found = q
    ? rivalries.filter((r) => r.batsman.toLowerCase().includes(q) || r.bowler.toLowerCase().includes(q))
    : rivalries;
  return (
    <div className="space-y-3">
      <SearchInput value={search} onChange={setSearch} placeholder="Batter or bowler" />
      {found.length ? (
        <MoreCards key={q} rivalries={found} card={card} />
      ) : (
        <NoResults query={search} onClear={() => setSearch("")} />
      )}
    </div>
  );
}

export default Versus;
