import { useState } from "react";

import type { Extra } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { keyClass, runButtonClass } from "./styles";

interface ExtraPopoverProps {
  /** Text on the pad key. */
  label: string;
  /** Heading inside the popover. */
  title: string;
  hint?: string;
  extra: Extra;
  /** Runs that can be taken off this kind of delivery (on top of any penalty run). */
  runOptions: number[];
  align?: "start" | "center" | "end";
  disabled?: boolean;
  // eslint-disable-next-line no-unused-vars
  onScore: (input: { runs: number; extra: Extra }) => void;
}

function ExtraPopover({ label, title, hint, extra, runOptions, align, disabled, onScore }: ExtraPopoverProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} modal onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="secondary"
            disabled={disabled}
            className={cn(keyClass, "text-sm text-muted-foreground", open && "ring-2 ring-primary")}
          />
        }
      >
        {label}
      </PopoverTrigger>
      <PopoverContent className="w-64 space-y-3 rounded-xl p-3" align={align}>
        <div>
          <p className="text-sm font-semibold">{title}</p>
          {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {runOptions.map((runs) => (
            <Button
              key={runs}
              variant="secondary"
              className={cn("h-12 rounded-lg text-lg font-semibold", runButtonClass(runs))}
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
