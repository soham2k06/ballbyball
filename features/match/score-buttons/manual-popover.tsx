import { useState } from "react";

import { Menu, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function ManualScorePopover({
  onRuns,
  onSwapStrike,
  disabled,
}: {
  // eslint-disable-next-line no-unused-vars
  onRuns: (runs: number) => void;
  onSwapStrike?: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(runs: number) {
    if (!Number.isInteger(runs) || runs < 1 || runs > 9) {
      setError("Enter runs between 1 and 9");
      return;
    }
    onRuns(runs);
    setOpen(false);
  }

  return (
    <Popover
      open={open}
      modal
      onOpenChange={(o) => {
        setOpen(o);
        setValue("");
        setError(null);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          disabled={disabled}
          className="size-20 w-full text-lg text-muted-foreground"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <div className="space-y-4">
          <div className="flex gap-2">
            {onSwapStrike && (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  onSwapStrike();
                  setOpen(false);
                }}
              >
                Swap Strike
              </Button>
            )}
            {[3, 5].map((runs) => (
              <Button key={runs} variant="secondary" className="w-full" onClick={() => submit(runs)}>
                {runs}
              </Button>
            ))}
          </div>
          <form
            className="space-y-1"
            onSubmit={(e) => {
              e.preventDefault();
              submit(parseInt(value));
            }}
          >
            <div className="flex w-full items-center gap-2">
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={9}
                className="w-full"
                placeholder="Manual Score"
                value={value}
                onChange={(e) => {
                  setValue(e.target.value);
                  setError(null);
                }}
              />
              <Button size="sm">Add</Button>
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          </form>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default ManualScorePopover;
