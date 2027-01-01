import { toast } from "sonner";

import { useSaveSettings, useSettings } from "@/api-hooks/use-settings";
import { CAP_PERIODS, CAP_PERIOD_TEXT, toCapPeriod } from "@/lib/cap-period";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";

/** Which matches count everywhere but on player profiles. Saved at once. */
function CapsDialog({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const { data, isError, refetch } = useSettings();
  const save = useSaveSettings();
  // Shows the new choice while it's on its way.
  const chosen = save.isPending ? save.variables.capPeriod : data?.capPeriod;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-[380px]">
        <DialogHeader>
          <DialogTitle>Stats period</DialogTitle>
          <DialogDescription>
            Show caps, records, versus and team results from all matches, this year&apos;s or this month&apos;s. Everyone
            who sees your profile sees the same. Player profiles always show everything.
          </DialogDescription>
        </DialogHeader>
        {isError ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Couldn&apos;t load your choice.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <Select
            aria-label="Stats period"
            value={chosen ?? ""}
            disabled={!data || save.isPending}
            onChange={(e) =>
              save.mutate(
                { capPeriod: toCapPeriod(e.target.value) },
                { onError: () => toast.error("That wasn't saved. Try again.") },
              )
            }
          >
            {!chosen && <option value="">Loading…</option>}
            {CAP_PERIODS.map((p) => (
              <option key={p} value={p}>
                {CAP_PERIOD_TEXT[p].label}
              </option>
            ))}
          </Select>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default CapsDialog;
