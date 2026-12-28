import { useState } from "react";

import { Link } from "@tanstack/react-router";

import { ArrowLeft, UserX } from "lucide-react";

import { usePlayerMatches } from "@/api-hooks/use-player-matches";
import { usePlayerStats } from "@/api-hooks/use-player-stats";
import { useUserRef } from "@/lib/hooks/use-user-ref";

import CapBadge from "@/components/cap-badge";
import { Initials, ListEmpty } from "@/components/list-page";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import { FormGuide } from "@/features/players/stats/form-guide";
import { MatchList } from "@/features/players/stats/player-matches";

import Career, { playedLine } from "./career";

/** Shown before "Show all", so a long history doesn't bury the page. */
const TOP = 8;

function Matches({ playerId }: { playerId: string }) {
  const userRef = useUserRef();
  const [showAll, setShowAll] = useState(false);
  const { data = [], isLoading } = usePlayerMatches(playerId);
  return (
    <section>
      <h2 className="mb-1.5 text-sm font-semibold">Match history</h2>
      <div className="overflow-hidden rounded-xl border bg-card">
        <MatchList
          data={showAll ? data : data.slice(0, TOP)}
          isFetching={isLoading}
          userRef={userRef}
        />
        {data.length > TOP && (
          <div className="border-t p-1">
            <Button
              variant="ghost"
              className="h-10 w-full"
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
            >
              {showAll ? "Show less" : `Show all ${data.length}`}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}

/** A player's full profile: career numbers with their matches alongside. */
function PlayerPage({ playerId }: { playerId: string }) {
  const userRef = useUserRef();
  const { data, isLoading, error } = usePlayerStats(playerId);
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
      <Link
        to="/players"
        search={search}
        className={buttonVariants({
          variant: "ghost",
          className: "-ml-2 h-10 px-2",
        })}
      >
        <ArrowLeft className="mr-1.5 size-4" /> Players
      </Link>

      <header className="flex items-center gap-3">
        <Initials name={data?.name ?? ""} className="size-14 text-lg" />
        <div className="min-w-0">
          {data ? (
            <>
              <h1 className="flex h-8 items-center gap-1.5 text-2xl font-bold tracking-tight">
                <span className="truncate">{data.name}</span>
                <CapBadge playerId={playerId} />
              </h1>
              <p className="h-5 text-sm text-muted-foreground">
                {playedLine(data)}
              </p>
            </>
          ) : (
            // Same heights as the text, so nothing jumps on load.
            <>
              <Skeleton className="my-1 h-6 w-40" />
              <Skeleton className="my-[3px] h-3.5 w-28" />
            </>
          )}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <FormGuide playerId={playerId} />
          <Career data={data} isLoading={isLoading} />
        </div>
        <Matches playerId={playerId} />
      </div>
    </div>
  );
}

export default PlayerPage;
