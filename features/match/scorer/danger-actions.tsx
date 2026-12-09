import { useState } from "react";

import { Link } from "@tanstack/react-router";

import { ChevronLeft, MoreVertical, RotateCcw, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function DangerActions({
  handleRestart,
  handleUndo,
  backLink,
  backLabel = "Back to matches",
}: {
  handleRestart: () => void;
  handleUndo: () => void;
  backLink: "/" | "/matches";
  backLabel?: string;
}) {
  const [confirmRestart, setConfirmRestart] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            name="danger-actions"
            title="danger-actions"
            aria-label="Match actions"
            size="icon"
            variant="secondary"
          >
            <MoreVertical size={20} />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem asChild>
            <Link to={backLink}>
              <ChevronLeft /> {backLabel}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleUndo}>
            <Undo2 /> Undo last ball
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={() => setConfirmRestart(true)}>
            <RotateCcw /> Restart match
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmRestart} onOpenChange={setConfirmRestart}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restart this match?</DialogTitle>
            <DialogDescription>
              Every ball scored so far will be deleted. This can&apos;t be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRestart(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                handleRestart();
                setConfirmRestart(false);
              }}
            >
              Restart match
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default DangerActions;
