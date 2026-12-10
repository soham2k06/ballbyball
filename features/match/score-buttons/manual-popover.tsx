import { useState } from "react";

import { ArrowLeftRight, Menu } from "lucide-react";

import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { keyClass } from "./styles";

/** "More" key: less common runs, a custom run count and swapping strike. */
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
      <PopoverTrigger
        render={
          <Button
            variant="secondary"
            disabled={disabled}
            aria-label="More: other runs, swap strike"
            title="More"
            className={cn(keyClass, open && "ring-2 ring-primary")}
          />
        }
      >
        <Menu className="size-6" strokeWidth={2.5} />
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3 rounded-xl p-3" align="end">
        <div className="space-y-2">
          <p className="text-sm font-semibold">Runs</p>
          <div className="grid grid-cols-2 gap-2">
            {[3, 5].map((runs) => (
              <Button
                key={runs}
                variant="secondary"
                className="h-12 rounded-lg text-lg font-semibold"
                onClick={() => submit(runs)}
              >
                {runs}
              </Button>
            ))}
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              submit(parseInt(value));
            }}
          >
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              max={9}
              className="h-10"
              placeholder="Other (1–9)"
              aria-label="Custom runs"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
            />
            <Button className="h-10">
              Add
            </Button>
          </form>
          {error && <p className="text-xs font-medium text-destructive">{error}</p>}
        </div>
        {onSwapStrike && (
          <Button
            variant="outline"
            className="h-11 w-full gap-2 rounded-lg"
            onClick={() => {
              onSwapStrike();
              setOpen(false);
            }}
          >
            <ArrowLeftRight className="size-4" />
            Swap strike
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

export default ManualScorePopover;
