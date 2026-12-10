import { useEffect, useState } from "react";

import { Link } from "@tanstack/react-router";

import { ChevronLeft, Clock, MoreVertical, RotateCcw, Smartphone, Undo2 } from "lucide-react";

import { haptic, hapticsEnabled, setHapticsEnabled } from "@/lib/haptics";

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
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function DangerActions({
  handleRestart,
  handleUndo,
  onChangeOvers,
  backLink,
  backLabel = "Back to matches",
  showHaptics,
}: {
  handleRestart: () => void;
  handleUndo: () => void;
  /** Adds a "Change overs" item. */
  onChangeOvers?: () => void;
  backLink: "/" | "/matches";
  backLabel?: string;
  /** Adds a haptics on/off switch (for scorers without a settings drawer). */
  showHaptics?: boolean;
}) {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [haptics, setHaptics] = useState(true);
  useEffect(() => setHaptics(hapticsEnabled()), []);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              name="danger-actions"
              title="danger-actions"
              aria-label="Match actions"
              size="icon"
              variant="secondary"
            />
          }
        >
          <MoreVertical size={20} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem render={<Link to={backLink} />}>
            <ChevronLeft /> {backLabel}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleUndo}>
            <Undo2 /> Undo last ball
          </DropdownMenuItem>
          {onChangeOvers && (
            <DropdownMenuItem onClick={onChangeOvers}>
              <Clock /> Change overs
            </DropdownMenuItem>
          )}
          {showHaptics && (
            <DropdownMenuCheckboxItem
              checked={haptics}
              onCheckedChange={(on) => {
                setHapticsEnabled(on);
                setHaptics(on);
                if (on) haptic("tap");
              }}
            >
              <Smartphone /> Haptics
            </DropdownMenuCheckboxItem>
          )}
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
