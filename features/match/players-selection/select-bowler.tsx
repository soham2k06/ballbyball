import { useState, type ReactNode } from "react";

import PickerDialog from "./picker-dialog";
import PlayerRow from "./player-row";
import { byAvailability, type PlayerOption } from "./select-batsman";

interface SelectBowlerProps {
  open: boolean;
  teamName: string;
  players: PlayerOption[];
  initial?: string | null;
  /** Extra context after the team name, e.g. "Over 3". */
  subtitle?: string;
  // eslint-disable-next-line no-unused-vars
  onSubmit: (playerId: string) => void;
  onUndo?: () => void;
  onClose?: () => void;
  /** Passed through to the dialog, e.g. the current score. */
  summary?: ReactNode;
}

/** Mount it fresh for every use so its state starts clean. */
function SelectBowler({ open, teamName, players, initial, subtitle, onSubmit, onUndo, onClose, summary }: SelectBowlerProps) {
  const [selected, setSelected] = useState<string | null>(initial ?? null);

  return (
    <PickerDialog
      open={open}
      title={onClose ? "Change bowler" : "Next bowler"}
      description={
        <>
          <span className="font-medium text-foreground">{teamName}</span>
          {subtitle && ` · ${subtitle}`}
        </>
      }
      submitLabel={selected ? "Confirm" : "Select a bowler"}
      error={selected ? null : "Select a bowler"}
      onSubmit={() => selected && onSubmit(selected)}
      onUndo={onUndo}
      onClose={onClose}
      summary={summary}
    >
      {byAvailability(players).map((p) => (
        <li key={p.id}>
          <PlayerRow
            playerId={p.id}
            name={p.name}
            detail={p.detail}
            insight={p.insight}
            selected={selected === p.id}
            disabled={p.disabled}
            tag={p.note}
            tagTone={p.warn ? "warn" : "default"}
            onClick={() => setSelected(p.id)}
          />
        </li>
      ))}
    </PickerDialog>
  );
}

export default SelectBowler;
