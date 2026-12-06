import { useState } from "react";

import { X } from "lucide-react";

import { abbreviateEntity, cn } from "@/lib/utils";
import type { PlayerSimplified } from "@/types";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export interface PlayerOption extends PlayerSimplified {
  /** Can't be picked (out, already batting, ...). */
  disabled?: boolean;
  /** Short status shown on the right ("Out", "Retired", ...). */
  note?: string;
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
  // eslint-disable-next-line no-unused-vars
  onSubmit: (playerIds: string[]) => void;
  onUndo?: () => void;
  /** When set the dialog can be dismissed (manual changes from settings). */
  onClose?: () => void;
}

/** Picks `count` batsmen. Mount it fresh for every use so its state starts clean. */
function SelectBatsman({
  open,
  teamName,
  players,
  count,
  positions,
  initial = [],
  onSubmit,
  onUndo,
  onClose,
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

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent removeCloseButton className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <DialogTitle className="text-2xl font-semibold tracking-tight">
            Select {count === 1 ? "Batsman" : "Batsmen"} - {abbreviateEntity(teamName)}
          </DialogTitle>
          {onClose ? (
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X />
            </Button>
          ) : (
            onUndo && (
              <Button variant="destructive" onClick={onUndo}>
                Undo
              </Button>
            )
          )}
        </div>
        <ul className="max-h-96 space-y-2 overflow-auto">
          {players.map((p) => {
            const index = selected.indexOf(p.id);
            const isSelected = index !== -1;
            const isFull = selected.length >= count && count > 1;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={p.disabled}
                  onClick={() => toggle(p.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded bg-muted p-2 text-left text-sm",
                    {
                      "bg-emerald-500 font-black text-emerald-950": isSelected,
                      "opacity-75": isFull && !isSelected,
                      "cursor-not-allowed brightness-50": p.disabled,
                    },
                  )}
                >
                  <span>{p.name}</span>
                  <span className="whitespace-nowrap">
                    {isSelected && positions?.[index]}
                    {!isSelected && p.note}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <Button disabled={selected.length !== count} onClick={() => onSubmit(selected)}>
          Submit
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export default SelectBatsman;
