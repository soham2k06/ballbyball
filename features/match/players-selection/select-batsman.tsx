import { useState, type ReactNode } from "react";

import type { PlayerSimplified } from "@/types";

import PickerDialog from "./picker-dialog";
import PlayerRow, { type RowInsight } from "./player-row";

export interface PlayerOption extends PlayerSimplified {
  /** Can't be picked (out, already batting, ...). */
  disabled?: boolean;
  /** Short status shown on the right ("Out", "Retired", ...). */
  note?: string;
  /** Show the note as a warning. */
  warn?: boolean;
  /** Muted second line, e.g. figures so far. */
  detail?: string;
  /** Coloured third line, e.g. a notable head-to-head. */
  insight?: RowInsight;
}

interface SelectBatsmanProps {
  open: boolean;
  teamName: string;
  players: PlayerOption[];
  /** How many players to pick (1 or 2). */
  count: number;
  /** Labels for the picks, in order (e.g. ["Striker", "Non-striker"]). */
  positions?: string[];
  initial?: string[];
  title?: string;
  // eslint-disable-next-line no-unused-vars
  onSubmit: (playerIds: string[]) => void;
  onUndo?: () => void;
  /** When set the dialog can be dismissed (manual changes from settings). */
  onClose?: () => void;
  /** Passed through to the dialog, e.g. the current score. */
  summary?: ReactNode;
}

/** Available players first, then the ones that can't be picked. */
export const byAvailability = (players: PlayerOption[]) =>
  [...players].sort((a, b) => Number(!!a.disabled) - Number(!!b.disabled));

/** Picks `count` batsmen. Mount it fresh for every use so its state starts clean. */
function SelectBatsman({
  open,
  teamName,
  players,
  count,
  positions,
  initial = [],
  title,
  onSubmit,
  onUndo,
  onClose,
  summary,
}: SelectBatsmanProps) {
  const [selected, setSelected] = useState<string[]>(initial.slice(0, count));

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (count === 1) return [id];
      if (prev.length >= count) return prev;
      return [...prev, id];
    });
  }

  const remaining = count - selected.length;
  const next = positions?.[selected.length];
  const hint =
    remaining > 0
      ? count > 1
        ? `Tap the ${next?.toLowerCase() ?? "batter"}${selected.length === 0 ? " first" : ""}`
        : "Who's coming in?"
      : "Ready";

  return (
    <PickerDialog
      open={open}
      title={title ?? (count === 1 ? `New ${positions?.[0]?.toLowerCase() ?? "batter"}` : "Opening batters")}
      description={
        <>
          <span className="font-medium text-foreground">{teamName}</span> · {hint}
        </>
      }
      submitLabel={remaining > 0 ? `Select ${remaining} more` : "Confirm"}
      error={remaining > 0 ? `Select ${remaining} more batter${remaining === 1 ? "" : "s"}` : null}
      onSubmit={() => onSubmit(selected)}
      onUndo={onUndo}
      onClose={onClose}
      summary={summary}
    >
      {byAvailability(players).map((p) => {
        const index = selected.indexOf(p.id);
        const isSelected = index !== -1;
        return (
          <li key={p.id}>
            <PlayerRow
              playerId={p.id}
              name={p.name}
              detail={p.detail}
              selected={isSelected}
              badge={count > 1 ? index + 1 : undefined}
              disabled={p.disabled || (!isSelected && count > 1 && remaining === 0)}
              tag={isSelected ? positions?.[index] : p.note}
              tagTone={isSelected ? "selected" : p.warn ? "warn" : "default"}
              onClick={() => toggle(p.id)}
            />
          </li>
        );
      })}
    </PickerDialog>
  );
}

export default SelectBatsman;
