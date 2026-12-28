import type { ReactNode } from "react";

import type { PlayerMatches, PlayerStats, RecordType } from "@/types";
import { rankBy, careerBatting, careerBowling } from "@/lib/scoring";

import CapBadge from "@/components/cap-badge";
import { Initials } from "@/components/list-page";

import { playedStr, winRate } from "./numbers";
import { Blank } from "./stat-blocks";

function Tile({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: ReactNode;
}) {
  return (
    <div className="min-w-0 px-1 py-3 text-center">
      <p className="truncate text-2xl font-bold tabular-nums">{value}</p>
      <p className="truncate text-xs text-muted-foreground">{label}</p>
      {/* Keeps its line while ranks load, so nothing jumps. */}
      <p className="mt-0.5 h-4 truncate text-[11px] font-semibold text-primary">
        {note}
      </p>
    </div>
  );
}

/** Who they are and the four numbers that sum them up. */
function PlayerHero({
  playerId,
  data,
  matches,
  records,
}: {
  playerId: string;
  /** Undefined while loading. */
  data: PlayerStats | undefined;
  /** Latest first. */
  matches: PlayerMatches[];
  records: RecordType[] | undefined;
}) {
  const place = (total: (r: RecordType) => number) => {
    const rank = records && rankBy(records, playerId, total);
    return rank && rank.of > 1 ? `#${rank.place} of ${rank.of}` : null;
  };
  const { won, decided, percent } = winRate(matches);

  return (
    <header className="overflow-hidden rounded-xl border bg-card">
      <div className="flex items-center gap-3 bg-primary/5 p-4">
        <Initials
          name={data?.name ?? " "}
          className="size-14 text-lg sm:size-16 sm:text-xl"
        />
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-1.5 text-2xl font-bold tracking-tight">
            <span className="truncate">
              {data?.name ?? <Blank>Player name</Blank>}
            </span>
            <CapBadge playerId={playerId} />
          </h1>
        </div>
      </div>
      <div className="grid grid-cols-4 divide-x border-t">
        <Tile label="Matches" value={data ? playedStr(data) : <Blank />} />
        <Tile
          label="Runs"
          value={data ? data.batting.runs : <Blank />}
          note={place((r) => careerBatting(r.id, r.batBalls).runs)}
        />
        <Tile
          label="Wickets"
          value={data ? data.bowling.wickets : <Blank />}
          note={place((r) => careerBowling(r.id, r.bowlBalls).wickets)}
        />
        <Tile
          label="Win rate"
          value={!data ? <Blank /> : percent === null ? "-" : `${percent}%`}
          note={decided ? `${won} of ${decided}` : null}
        />
      </div>
    </header>
  );
}

export default PlayerHero;
