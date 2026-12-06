import { useState } from "react";

import { WICKET_META, type BallInput, type Extra, type WicketKind } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { PlayerSimplified } from "@/types";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";

interface WicketDialogProps {
  kind: WicketKind;
  striker: PlayerSimplified;
  nonStriker: PlayerSimplified | null;
  fielders: PlayerSimplified[];
  // eslint-disable-next-line no-unused-vars
  onScore: (input: BallInput) => void;
  // eslint-disable-next-line no-unused-vars
  onRetire: (playerId: string) => void;
  onClose: () => void;
}

const RUN_OUT_RUNS = [0, 1, 2, 3, 4, 5, 6];
const RUN_OUT_EXTRAS: { value: Extra | null; label: string }[] = [
  { value: null, label: "None" },
  { value: "WIDE", label: "Wide" },
  { value: "NO_BALL", label: "No ball" },
  { value: "BYE", label: "Bye" },
];
const STUMPED_EXTRAS: { value: Extra | null; label: string }[] = [
  { value: null, label: "Legal ball" },
  { value: "WIDE", label: "Wide" },
];

function Choice({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex w-full items-center justify-center rounded bg-muted p-2 text-sm", {
        "bg-emerald-500 font-black text-emerald-950": selected,
      })}
    >
      {children}
    </button>
  );
}

/**
 * Details for a dismissal that needs more than one tap: fielder, who is out,
 * runs completed and extras for run outs, and who retires for retired hurt.
 * Mount it fresh for every wicket so no choice leaks into the next one.
 */
function WicketDialog({ kind, striker, nonStriker, fielders, onScore, onRetire, onClose }: WicketDialogProps) {
  const meta = WICKET_META[kind];
  const isRunOut = kind === "RUN_OUT";
  const isRetired = kind === "RETIRED_HURT";
  const canPickWho = (isRunOut || isRetired) && !!nonStriker;

  const [who, setWho] = useState<string | null>(canPickWho ? null : striker.id);
  const [fielderId, setFielderId] = useState<string | null>(null);
  const [runs, setRuns] = useState(0);
  const [extra, setExtra] = useState<Extra | null>(null);

  const ready = !!who && (!meta.needsFielder || !!fielderId);
  // A catch has nothing to choose but the fielder, so tapping one records it.
  const instant = kind === "CAUGHT";

  function confirm() {
    if (!ready || !who) return;
    if (isRetired) onRetire(who);
    else
      onScore({
        runs: isRunOut ? runs : 0,
        extra,
        wicket: { kind, playerOutId: who, fielderId },
      });
  }

  const extras = isRunOut ? RUN_OUT_EXTRAS : kind === "STUMPED" ? STUMPED_EXTRAS : null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92%] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{meta.label}</DialogTitle>
        </DialogHeader>

        {canPickWho && (
          <div className="space-y-1">
            <Label>{isRetired ? "Who is retiring?" : "Who is out?"}</Label>
            <div className="flex gap-2">
              {[striker, nonStriker!].map((p) => (
                <Choice key={p.id} selected={who === p.id} onClick={() => setWho(p.id)}>
                  {p.name}
                  {p.id === striker.id && "*"}
                </Choice>
              ))}
            </div>
          </div>
        )}

        {isRunOut && (
          <div className="space-y-1">
            <Label>Runs completed</Label>
            <div className="grid grid-cols-7 gap-1">
              {RUN_OUT_RUNS.map((r) => (
                <Choice key={r} selected={runs === r} onClick={() => setRuns(r)}>
                  {r}
                </Choice>
              ))}
            </div>
          </div>
        )}

        {extras && (
          <div className="space-y-1">
            <Label>Delivery</Label>
            <div className="flex gap-1">
              {extras.map((e) => (
                <Choice key={e.label} selected={extra === e.value} onClick={() => setExtra(e.value)}>
                  {e.label}
                </Choice>
              ))}
            </div>
          </div>
        )}

        {meta.needsFielder && (
          <div className="space-y-1">
            <Label>Fielder</Label>
            <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto">
              {fielders.map((f) => (
                <Choice
                  key={f.id}
                  selected={fielderId === f.id}
                  onClick={() =>
                    instant
                      ? onScore({ runs: 0, extra: null, wicket: { kind, playerOutId: striker.id, fielderId: f.id } })
                      : setFielderId(f.id)
                  }
                >
                  {f.name}
                </Choice>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2">
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Cancel
          </Button>
          {!instant && (
            <Button className="w-full" disabled={!ready} onClick={confirm}>
              Confirm
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default WicketDialog;
