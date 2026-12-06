import { useState } from "react";

import { WICKET_META, type WicketKind } from "@/lib/scoring";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function WicketPopover({
  kinds,
  disabled,
  onWicket,
}: {
  kinds: WicketKind[];
  disabled?: boolean;
  // eslint-disable-next-line no-unused-vars
  onWicket: (kind: WicketKind) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} modal onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          size="lg"
          variant="destructive"
          disabled={disabled}
          className="h-20 rounded-none text-lg font-bold"
        >
          OUT
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="grid w-full grid-cols-2 gap-2">
        {kinds.map((kind) => (
          <Button
            key={kind}
            size="sm"
            variant={kind === "RETIRED_HURT" ? "secondary" : "default"}
            onClick={() => {
              setOpen(false);
              onWicket(kind);
            }}
          >
            {WICKET_META[kind].label}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

export default WicketPopover;
