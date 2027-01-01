import { battingLine, partnerships, type Ball, type Lineup } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { PlayerSimplified } from "@/types";
import CapBadge from "@/components/cap-badge";

import { PlayerName } from "@/features/players/profile/player-profile";

interface BatsmanScoresProps {
  players: PlayerSimplified[];
  lineup: Lineup;
  /** Balls of the current innings. */
  balls: Ball[];
  /** Makes the rows tappable, e.g. to change who is batting. */
  onSelect?: () => void;
}

/** Name column takes the rest; numbers are narrow, right-aligned and tabular. */
const ROW = "grid grid-cols-[minmax(0,1fr)_2rem_2rem_2rem_2rem_2.75rem] items-center gap-x-1 px-4";
/** Tighter than the scorecard: the score, both batters, the bowler and the pad share one phone screen. */
const HEAD = "pb-0.5 text-xs text-muted-foreground";

/** What the rows are, then the stat column names. */
export function TableHead({ title, cols }: { title: React.ReactNode; cols: string[] }) {
  return (
    <div className={cn(ROW, HEAD, "text-right")}>
      <span className="truncate text-left">{title}</span>
      {cols.map((c) => (
        <span key={c}>{c}</span>
      ))}
    </div>
  );
}

const BATTING_COLS = ["R", "B", "4s", "6s", "SR"];
const BattingHead = ({ title = "Batter" }: { title?: React.ReactNode }) => (
  <TableHead title={title} cols={BATTING_COLS} />
);

/** One player, as tall as its text. */
const PLAYER_ROW = "py-1 text-right text-sm tabular-nums";

/** One stat row; a button when `onSelect` is given. */
export function PlayerRow({
  onSelect,
  label,
  children,
}: {
  onSelect?: () => void;
  label: string;
  children: React.ReactNode;
}) {
  if (!onSelect) return <div className={cn(ROW, PLAYER_ROW)}>{children}</div>;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={label}
      // The ::after makes it 40px to tap without taking more room.
      className={cn(
        ROW,
        PLAYER_ROW,
        "relative w-full transition-colors after:absolute after:inset-x-0 after:-inset-y-1.5 after:content-[''] hover:bg-muted/60 active:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

/** The name opens the player's profile, unless the row is already a button that does something else. */
export function NameCell({ plain, ...props }: { id: string; name: string; plain: boolean; className: string }) {
  if (plain) return <span className={props.className}>{props.name}</span>;
  return <PlayerName {...props} />;
}

function BatsmanScores({ players, lineup, balls, onSelect }: BatsmanScoresProps) {
  const ids = [lineup.strikerId, lineup.nonStrikerId].filter((id): id is string => !!id);
  // The stand in progress; a new pair (or one not yet faced a ball together) starts at 0 (0).
  const last = partnerships(balls).at(-1);
  const stand =
    ids.length === 2 && last?.unbroken && ids.every((id) => last.batters.some((b) => b.id === id))
      ? last
      : null;

  return (
    <div className="py-1.5">
      <BattingHead
        title={
          ids.length === 2 ? (
            <>
              Partnership <span className="font-semibold text-foreground">{stand?.runs ?? 0}</span> ({stand?.balls ?? 0})
            </>
          ) : undefined
        }
      />
      {ids.length === 0 && <p className="px-4 py-1 text-sm text-muted-foreground">No batters selected</p>}
      {ids.map((id) => {
        const player = players.find((p) => p.id === id);
        const line = battingLine(balls, id);
        const onStrike = id === lineup.strikerId;
        return (
          <PlayerRow key={id} onSelect={onSelect} label={`Change batters (${player?.name ?? "Unknown"})`}>
            <span className="flex min-w-0 items-center gap-1.5 text-left">
              <NameCell
                id={id}
                name={player?.name ?? "Unknown"}
                plain={!!onSelect}
                className={cn("truncate", onStrike ? "font-semibold" : "font-medium text-muted-foreground")}
              />
              <CapBadge playerId={id} />
              {onStrike && <span role="img" aria-label="On strike" className="size-1.5 shrink-0 rounded-full bg-primary" />}
            </span>
            <span className="font-bold">{line.runs}</span>
            <span className="text-muted-foreground">{line.balls}</span>
            <span>{line.fours}</span>
            <span>{line.sixes}</span>
            <span className="text-muted-foreground">{line.strikeRate}</span>
          </PlayerRow>
        );
      })}
    </div>
  );
}

export default BatsmanScores;
