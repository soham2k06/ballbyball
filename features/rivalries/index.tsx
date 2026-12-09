import { Swords } from "lucide-react";
import { useQueryState } from "nuqs";

import { useRivalries } from "@/api-hooks/use-rivalries";
import { usePlayers } from "@/lib/hooks";
import { useOwnerRef } from "@/lib/hooks/use-owner-ref";
import { useUserRef } from "@/lib/hooks/use-user-ref";
import { shareUrl } from "@/lib/share";

import DatePicker from "../records/date-picker";

import PlayerSelection from "./player-selection";
import RivalryCard from "./rivalry-card";
import RivalryCardSkeleton from "./rivalry-card-skeleton";

const GRID = "grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4";

function RivalriesList() {
  const userRef = useUserRef();
  const ownerRef = useOwnerRef();
  const { players } = usePlayers({ userRef });
  const [player, setPlayer] = useQueryState("player");
  const [batsman, setBatsman] = useQueryState("batsman");
  const [bowler, setBowler] = useQueryState("bowler");
  const [allState, setAllState] = useQueryState("all");
  const [date, setDate] = useQueryState("date");

  const { rivalries, isFetching } = useRivalries({
    player,
    batsman,
    bowler,
    all: allState === "true",
    date,
  });
  const hasQuery = !!player || !!batsman || !!bowler || !!allState;

  return (
    <div className="w-full">
      <PlayerSelection
        players={players}
        batsman={batsman}
        bowler={bowler}
        player={player}
        setBatsman={setBatsman}
        setBowler={setBowler}
        setPlayer={setPlayer}
        allState={allState}
        setAllState={setAllState}
      >
        <div className="flex items-center justify-between gap-2 border-t pt-3">
          <span className="shrink-0 text-xs text-muted-foreground">Matches played</span>
          <div className="w-52 min-w-0">
            <DatePicker date={date} setDate={setDate} />
          </div>
        </div>
      </PlayerSelection>

      {isFetching ? (
        <ul className={GRID}>
          {[...Array(8)].map((_, i) => (
            <RivalryCardSkeleton key={i} />
          ))}
        </ul>
      ) : rivalries?.length ? (
        <ul className={GRID}>
          {rivalries.map((rivalry) => (
            <RivalryCard
              key={`${rivalry.batsmanId}-${rivalry.bowlerId}`}
              rivalry={rivalry}
              player={player}
              shareUrl={shareUrl("/rivalries", ownerRef, {
                batsman: rivalry.batsmanId,
                bowler: rivalry.bowlerId,
                date,
              })}
              scope={date ? `Matches ${date.replace("..", " to ")}` : "All-time"}
            />
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center rounded-xl border border-dashed px-6 py-10 text-center">
          <Swords className="mb-3 size-6 text-muted-foreground" />
          <p className="font-medium">{hasQuery ? "No match-ups found" : "Pick who to compare"}</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {hasQuery
              ? "These players haven't faced each other yet. Try another pair or widen the dates."
              : "Choose a player to see everyone they've faced, or pick a batter and a bowler for their head-to-head."}
          </p>
        </div>
      )}
    </div>
  );
}

export default RivalriesList;
