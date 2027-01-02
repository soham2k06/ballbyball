import type { ReactNode } from "react";

import { ChevronRight } from "lucide-react";

import type { PlayerMatches, PlayerStats, RecordType } from "@/types";
import { rankBy, careerBatting, careerBowling } from "@/lib/scoring";

import CapBadge from "@/components/cap-badge";
import { Initials } from "@/components/list-page";
import SharedMark from "@/components/shared-mark";

import { playedLine, winRate } from "./numbers";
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

/** Who they are, a way into their matches, and the three numbers that sum them up. */
function PlayerHero({
  playerId,
  data,
  matches,
  records,
  onShowMatches,
  filter,
}: {
  playerId: string;
  /** Undefined while loading. */
  data: PlayerStats | undefined;
  /** Latest first. */
  matches: PlayerMatches[];
  records: RecordType[] | undefined;
  onShowMatches: () => void;
  /** Which matches the numbers are from. */
  filter?: ReactNode;
}) {
  const place = (total: (r: RecordType) => number) => {
    const rank = records && rankBy(records, playerId, total);
    return rank && rank.of > 1 ? `#${rank.place} of ${rank.of}` : null;
  };
  const { won, decided, percent } = winRate(matches);

  return (
    <header className="overflow-hidden rounded-2xl border bg-card">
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
          <button
            type="button"
            aria-haspopup="dialog"
            disabled={!data}
            onClick={onShowMatches}
            className="-ml-1 mt-0.5 flex max-w-full items-center gap-0.5 rounded-full px-1 py-1 text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="truncate">
              {data ? playedLine(data) : <Blank>00 matches played</Blank>}
            </span>
            {data && <ChevronRight aria-hidden className="size-4 shrink-0" />}
          </button>
        </div>
        <SharedMark className="self-start lg:hidden" />
      </div>
      {filter && (
        <div className="flex items-center justify-between gap-3 border-t py-2 pl-4 pr-3 text-sm text-muted-foreground">
          Stats from
          {filter}
        </div>
      )}
      <div className="grid grid-cols-3 divide-x border-t">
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
