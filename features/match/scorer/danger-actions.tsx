import { useEffect, useState, type ReactNode } from "react";

import { Link } from "@tanstack/react-router";

import { ChevronLeft, MoreVertical, RotateCcw } from "lucide-react";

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
  canRestart = true,
  back,
  children,
}: {
  handleRestart: () => void;
  canRestart?: boolean;
  /** A way out, for scorers without a back button. */
  back?: { to: "/" | "/matches"; label: string };
  /** More menu items, first in the list. */
  children?: ReactNode;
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
              title="More"
              aria-label="Match actions"
              size="icon"
              variant="ghost"
            />
          }
        >
          <MoreVertical size={20} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          {back && (
            <DropdownMenuItem render={<Link to={back.to} />}>
              <ChevronLeft /> {back.label}
            </DropdownMenuItem>
          )}
          {children}
          <DropdownMenuCheckboxItem
            checked={haptics}
            onCheckedChange={(on) => {
              setHapticsEnabled(on);
              setHaptics(on);
              if (on) haptic("tap");
            }}
          >
            Vibrate on every ball
          </DropdownMenuCheckboxItem>
          {canRestart && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirmRestart(true)}>
                <RotateCcw /> Restart match
              </DropdownMenuItem>
            </>
          )}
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
