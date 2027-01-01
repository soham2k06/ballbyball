import { useState } from "react";

import { WICKET_META, type WicketKind } from "@/lib/scoring";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import { keyClass } from "./styles";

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
  const dismissals = kinds.filter((k) => k !== "RETIRED_HURT");
  const canRetire = kinds.includes("RETIRED_HURT");

  const pick = (kind: WicketKind) => {
    setOpen(false);
    onWicket(kind);
  };

  return (
    <Popover open={open} modal onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="destructive"
            disabled={disabled}
            className={cn(keyClass, "bg-red-600 text-lg font-bold text-white hover:bg-red-600/90", open && "ring-2 ring-red-600 ring-offset-2 ring-offset-page")}
          />
        }
      >
        Out
      </PopoverTrigger>
      <PopoverContent align="end" side="top" className="w-72 space-y-3 rounded-2xl p-3">
        <p className="text-sm font-semibold">How was the batter out?</p>
        <div className="grid grid-cols-2 gap-2">
          {dismissals.map((kind) => (
            <Button
              key={kind}
              variant="secondary"
              className="hover:bg-destructive hover:text-destructive-foreground"
              onClick={() => pick(kind)}
            >
              {WICKET_META[kind].label}
            </Button>
          ))}
        </div>
        {canRetire && (
          <Button
            variant="outline"
            className="h-auto w-full flex-col gap-0 px-5 py-2"
            onClick={() => pick("RETIRED_HURT")}
          >
            <span>{WICKET_META.RETIRED_HURT.label}</span>
            <span className="text-[11px] font-normal text-muted-foreground">Not a wicket · can bat again later</span>
          </Button>
        )}
      </PopoverContent>
    </Popover>
  );
}

export default WicketPopover;
