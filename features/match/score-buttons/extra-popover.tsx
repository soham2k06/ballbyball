import { useState } from "react";

import type { Extra } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export const runButtonClass = (runs: number) =>
  cn({
    "bg-amber-400 font-semibold text-amber-950 hover:bg-amber-500 dark:bg-amber-600 dark:text-amber-50":
      runs === 6,
    "bg-emerald-500 text-emerald-50 hover:bg-emerald-400 dark:bg-emerald-600": runs === 4,
    "hover:brightness-95": runs === 4 || runs === 6,
  });

interface ExtraPopoverProps {
  label: string;
  extra: Extra;
  /** Runs that can be taken off this kind of delivery (on top of any penalty run). */
  runOptions: number[];
  align?: "start" | "center" | "end";
  disabled?: boolean;
  // eslint-disable-next-line no-unused-vars
  onScore: (input: { runs: number; extra: Extra }) => void;
}

function ExtraPopover({ label, extra, runOptions, align, disabled, onScore }: ExtraPopoverProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} modal onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size="lg"
          variant="secondary"
          disabled={disabled}
          className="h-20 rounded-none text-lg text-muted-foreground"
        >
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-60" align={align}>
        <div className="grid w-full grid-cols-3 gap-2">
          {runOptions.map((runs) => (
            <Button
              key={runs}
              variant="secondary"
              className={runButtonClass(runs)}
              onClick={() => {
                onScore({ runs, extra });
                setOpen(false);
              }}
            >
              {runs}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default ExtraPopover;
