import { useState } from "react";

import { X } from "lucide-react";

import { abbreviateEntity, cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

import type { PlayerOption } from "./select-batsman";

interface SelectBowlerProps {
  open: boolean;
  teamName: string;
  players: PlayerOption[];
  initial?: string | null;
  // eslint-disable-next-line no-unused-vars
  onSubmit: (playerId: string) => void;
  onUndo?: () => void;
  onClose?: () => void;
}

/** Mount it fresh for every use so its state starts clean. */
function SelectBowler({ open, teamName, players, initial, onSubmit, onUndo, onClose }: SelectBowlerProps) {
  const [selected, setSelected] = useState<string | null>(initial ?? null);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose?.()}>
      <DialogContent removeCloseButton className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <DialogTitle className="text-2xl font-semibold tracking-tight">
            Select Bowler - {abbreviateEntity(teamName)}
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
          {players.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={p.disabled}
                onClick={() => setSelected(p.id)}
                className={cn("flex w-full items-center justify-between rounded bg-muted p-2 text-left text-sm", {
                  "bg-emerald-500 font-black text-emerald-950": selected === p.id,
                  "opacity-75": !!selected && selected !== p.id,
                  "cursor-not-allowed brightness-50": p.disabled,
                })}
              >
                <span>{p.name}</span>
                <span className="whitespace-nowrap text-xs">{p.note}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button disabled={!selected} onClick={() => selected && onSubmit(selected)}>
          Submit
        </Button>
      </DialogContent>
    </Dialog>
  );
}

export default SelectBowler;
