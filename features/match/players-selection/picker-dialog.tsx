import type { ReactNode } from "react";

import { X } from "lucide-react";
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
  onClose: () => void;
  children: ReactNode;
}

/** Frame shared by the dialogs that change who is batting or bowling: header, scrolling list, sticky confirm. */
function PickerDialog({
  open,
  title,
  description,
  submitLabel,
  error,
  onSubmit,
  onClose,
  children,
}: PickerDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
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
          <Button variant="ghost" size="icon" className="-mr-2 shrink-0" aria-label="Close" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>
        <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">{children}</ul>
        <div className="border-t p-3">
          <Button className="w-full" onClick={() => (error ? toast.error(error) : onSubmit())}>
            {submitLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default PickerDialog;
