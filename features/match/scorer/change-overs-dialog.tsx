import { useState } from "react";

import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { useUpdateMatch } from "@/lib/hooks";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import LoadingButton from "@/components/ui/loading-button";

import OverPresets from "@/features/matches/over-presets";

const MAX_OVERS = 50;

interface ChangeOversDialogProps {
  matchId: string;
  overs: number;
  /** Overs already bowled in the longer innings; the new value can't go below it. */
  minOvers: number;
  onClose: () => void;
}

/** Changes the overs per side of a match that's already under way. Mount it fresh each time. */
function ChangeOversDialog({ matchId, overs, minOvers, onClose }: ChangeOversDialogProps) {
  const [value, setValue] = useState(overs);
  const { mutate, isPending } = useUpdateMatch();

  const isValid = (n: number) => Number.isInteger(n) && n >= minOvers && n <= MAX_OVERS;
  const valid = isValid(value);

  function save(next = value) {
    if (!isValid(next)) return;
    if (next === overs) return onClose();
    mutate(
      { id: matchId, overs: next },
      {
        onSuccess: () => {
          toast.success(`Overs changed to ${next}`);
          onClose();
        },
        onError: () => toast.error("Couldn't change the overs. Try again."),
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change overs</DialogTitle>
          <DialogDescription>
            Overs per side for both innings.
            {minOvers > 1 && ` At least ${minOvers}, since that many have been bowled.`}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="space-y-2">
            <OverPresets
              value={value}
              min={minOvers}
              disabled={isPending}
              onPick={(n) => {
                setValue(n);
                save(n);
              }}
            />
            <p className="pt-2 text-xs text-muted-foreground">Or set your own</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label="Fewer overs"
              disabled={value <= minOvers}
              onClick={() => setValue((v) => Math.max(minOvers, (v || 0) - 1))}
            >
              <Minus className="size-4" />
            </Button>
            <Input
              type="number"
              inputMode="numeric"
              aria-label="Overs"
              className="text-center text-base font-semibold tabular-nums"
              value={value || ""}
              onChange={(e) => setValue(parseInt(e.target.value.replace(/^0+/, "")))}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label="More overs"
              disabled={value >= MAX_OVERS}
              onClick={() => setValue((v) => Math.min(MAX_OVERS, (v || 0) + 1))}
            >
              <Plus className="size-4" />
            </Button>
          </div>
          {!valid && (
            <p className="text-sm text-destructive">
              Pick between {minOvers} and {MAX_OVERS} overs.
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <LoadingButton type="submit" disabled={!valid || isPending} loading={isPending}>
              Save
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default ChangeOversDialog;
