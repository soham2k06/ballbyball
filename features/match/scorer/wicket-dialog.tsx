import { useState } from "react";
import { toast } from "sonner";

import { WICKET_META, type BallInput, type Extra, type WicketKind } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import type { PlayerSimplified } from "@/types";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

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
/** Stumpings and hit wickets can happen off a wide, but not off a no-ball. */
const LEGAL_OR_WIDE: { value: Extra | null; label: string }[] = [
  { value: null, label: "Legal ball" },
  { value: "WIDE", label: "Wide" },
];

function Choice({
  selected,
  onClick,
  children,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "flex h-11 w-full min-w-0 items-center justify-center rounded-lg border border-transparent bg-muted/60 px-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected && "border-emerald-500 bg-emerald-500/10 font-semibold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400",
        className,
      )}
    >
      <span className="truncate">{children}</span>
    </button>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

/**
 * Details for a dismissal that needs more than one tap: fielder, who is out,
 * runs completed and extras for run outs, legal ball or wide for stumpings and
 * hit wickets, and who retires for retired hurt.
 * Mount it fresh for every wicket so no choice leaks into the next one.
 */
function WicketDialog({ kind, striker, nonStriker, fielders, onScore, onRetire, onClose }: WicketDialogProps) {
  const meta = WICKET_META[kind];
  const isRunOut = kind === "RUN_OUT";
  const isRetired = kind === "RETIRED_HURT";
  const isHitWicket = kind === "HIT_WICKET";
  const canPickWho = (isRunOut || isRetired) && !!nonStriker;

  const [who, setWho] = useState<string | null>(canPickWho ? null : striker.id);
  const [fielderId, setFielderId] = useState<string | null>(null);
  const [runs, setRuns] = useState(0);
  const [extra, setExtra] = useState<Extra | null>(null);

  const ready = !!who && (!meta.needsFielder || !!fielderId);
  // A catch has nothing to choose but the fielder, and a hit wicket nothing but
  // the delivery, so tapping that one choice records the wicket.
  const instant = kind === "CAUGHT" || isHitWicket;

  function confirm() {
    if (!who) {
      toast.error(isRetired ? "Pick who is retiring" : "Pick who is out");
      return;
    }
    if (!ready) {
      toast.error(kind === "CAUGHT" ? "Pick who took the catch" : "Pick the fielder");
      return;
    }
    if (isRetired) onRetire(who);
    else
      onScore({
        runs: isRunOut ? runs : 0,
        extra,
        wicket: { kind, playerOutId: who, fielderId },
      });
  }

  const extras = isRunOut ? RUN_OUT_EXTRAS : kind === "STUMPED" || isHitWicket ? LEGAL_OR_WIDE : null;

  const description = isRetired
    ? "Not a wicket. The batter can come back later."
    : kind === "CAUGHT"
      ? `${striker.name} is out. Tap the fielder who took the catch.`
      : isHitWicket
        ? `${striker.name} is out. Was it a legal ball or a wide?`
      : canPickWho
        ? "Fill in the details, then confirm."
        : `${striker.name} is out.`;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        removeCloseButton
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:p-0"
      >
        <DialogHeader className="space-y-0.5 border-b px-4 py-3 text-left">
          <DialogTitle className="text-lg">{meta.label}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          {canPickWho && (
            <Section label={isRetired ? "Who is retiring?" : "Who is out?"}>
              <div className="grid grid-cols-2 gap-2">
                {[striker, nonStriker!].map((p) => (
                  <Choice key={p.id} selected={who === p.id} onClick={() => setWho(p.id)}>
                    {p.name}
                    {p.id === striker.id && "*"}
                  </Choice>
                ))}
              </div>
            </Section>
          )}

          {isRunOut && (
            <Section label="Runs completed">
              <div className="grid grid-cols-7 gap-1.5">
                {RUN_OUT_RUNS.map((r) => (
                  <Choice key={r} selected={runs === r} onClick={() => setRuns(r)} className="px-0">
                    {r}
                  </Choice>
                ))}
              </div>
            </Section>
          )}

          {extras && (
            <Section label="Delivery">
              <div className={cn("grid gap-1.5", extras.length > 2 ? "grid-cols-4" : "grid-cols-2")}>
                {extras.map((e) => (
                  <Choice
                    key={e.label}
                    selected={!instant && extra === e.value}
                    onClick={() =>
                      isHitWicket
                        ? onScore({ runs: 0, extra: e.value, wicket: { kind, playerOutId: striker.id, fielderId: null } })
                        : setExtra(e.value)
                    }
                  >
                    {e.label}
                  </Choice>
                ))}
              </div>
            </Section>
          )}

          {meta.needsFielder && (
            <Section label={kind === "CAUGHT" ? "Caught by" : "Fielder"}>
              <div className="grid grid-cols-2 gap-2">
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
            </Section>
          )}
        </div>

        <div className="flex gap-2 border-t p-3">
          <Button variant="secondary" className="h-11 w-full rounded-xl" onClick={onClose}>
            Cancel
          </Button>
          {!instant && (
            <Button
              variant={isRetired ? "default" : "destructive"}
              className="h-11 w-full rounded-xl"
              onClick={confirm}
            >
              {isRetired ? "Retire batter" : "Confirm wicket"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default WicketDialog;
