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
export const ROW = "grid grid-cols-[minmax(0,1fr)_2rem_2rem_2rem_2rem_2.75rem] items-center gap-x-1 px-3";
export const HEAD = "text-[11px] font-bold uppercase tracking-wide text-muted-foreground";

/** Stat column names. The title is for screen readers only; the columns make it clear on screen. */
export function TableHead({ title, cols }: { title: string; cols: string[] }) {
  return (
    <div className={cn(ROW, HEAD, "pb-0.5 text-right")}>
      <span>
        <span className="sr-only">{title}</span>
      </span>
      {cols.map((c) => (
        <span key={c}>{c}</span>
      ))}
    </div>
  );
}

export const BATTING_COLS = ["R", "B", "4s", "6s", "SR"];
export const BattingHead = () => <TableHead title="Batting" cols={BATTING_COLS} />;

/** Height of one player row (py-1 + text-sm line). */
export const PLAYER_ROW = "py-1 text-right text-sm tabular-nums";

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
      className={cn(ROW, PLAYER_ROW, "w-full transition-colors hover:bg-muted/60 active:bg-muted")}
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
      <BattingHead />
      {ids.length === 0 && <p className="px-3 py-1 text-sm text-muted-foreground">No batters selected</p>}
      {ids.map((id) => {
        const player = players.find((p) => p.id === id);
        const line = battingLine(balls, id);
        const onStrike = id === lineup.strikerId;
        return (
          <PlayerRow key={id} onSelect={onSelect} label={`Change batters (${player?.name ?? "Unknown"})`}>
            <span className="flex min-w-0 items-center gap-1.5 text-left">
              <span
                aria-label={onStrike ? "On strike" : undefined}
                className={cn("size-1.5 shrink-0 rounded-full", onStrike ? "bg-emerald-500" : "bg-transparent")}
              />
              <NameCell
                id={id}
                name={player?.name ?? "Unknown"}
                plain={!!onSelect}
                className={cn("truncate", onStrike ? "font-semibold" : "font-medium text-muted-foreground")}
              />
              <CapBadge playerId={id} />
            </span>
            <span className="font-bold">{line.runs}</span>
            <span className="text-muted-foreground">{line.balls}</span>
            <span>{line.fours}</span>
            <span>{line.sixes}</span>
            <span className="text-muted-foreground">{line.strikeRate}</span>
          </PlayerRow>
        );
      })}
      {ids.length === 2 && (
        <p className="px-3 pt-1 text-xs tabular-nums text-muted-foreground">
          Partnership{" "}
          <span className="font-semibold text-foreground">{stand?.runs ?? 0}</span> ({stand?.balls ?? 0})
        </p>
      )}
    </div>
  );
}

export default BatsmanScores;
