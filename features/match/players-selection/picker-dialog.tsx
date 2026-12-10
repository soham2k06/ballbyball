import type { ReactNode } from "react";

import { Undo2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

interface PickerDialogProps {
  open: boolean;
  title: string;
  description: ReactNode;
  submitLabel: string;
  /** Why the choice can't be confirmed yet, shown as a toast on submit; null when it can. */
  error: string | null;
  onSubmit: () => void;
  onUndo?: () => void;
  /** When set the dialog can be dismissed (manual changes from settings). */
  onClose?: () => void;
  /** Shown between the header and the list, e.g. the current score. */
  summary?: ReactNode;
  children: ReactNode;
}

/** Frame shared by the batter and bowler pickers: header, scrolling list, sticky confirm. */
function PickerDialog({
  open,
  title,
  description,
  submitLabel,
  error,
  onSubmit,
  onUndo,
  onClose,
  summary,
  children,
}: PickerDialogProps) {
  return (
    <Dialog
      open={open}
      // Without onClose the pick is mandatory: Escape and outside taps do nothing.
      onOpenChange={(o, details) => {
        if (o) return;
        if (onClose) onClose();
        else details.cancel();
      }}
    >
      <DialogContent
        removeCloseButton
        initialFocus={false}
        className="flex flex-col gap-0 overflow-hidden p-0 sm:p-0"
      >
        <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0 space-y-0.5">
            <DialogTitle className="text-lg">{title}</DialogTitle>
            <DialogDescription className="truncate">{description}</DialogDescription>
          </div>
          {onClose ? (
            <Button variant="ghost" size="icon" className="-mr-2 shrink-0" aria-label="Close" onClick={onClose}>
              <X className="size-5" />
            </Button>
          ) : (
            onUndo && (
              <Button variant="outline" size="sm" className="shrink-0 gap-1.5 text-destructive" onClick={onUndo}>
                <Undo2 className="size-4" />
                Undo ball
              </Button>
            )
          )}
        </div>
        {summary}
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">{children}</ul>
        <div className="border-t p-3">
          <Button className="h-11 w-full rounded-xl text-base" onClick={() => (error ? toast.error(error) : onSubmit())}>
            {submitLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default PickerDialog;
