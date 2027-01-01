import type { ReactNode } from "react";

import { useMediaQuery } from "@/lib/hooks/use-media-query";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PlayerProfileProvider } from "@/features/players/profile/player-profile";

import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

/** A full leaderboard: bottom sheet on phones, dialog on wider screens. The body scrolls under a fixed header. */
export function RecordSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  // eslint-disable-next-line no-unused-vars
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}) {
  const isMobile = useMediaQuery("(max-width: 640px)");

  if (isMobile)
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="h-[85dvh]">
          <DrawerHeader className="border-b px-4 pb-3 pt-3 text-left">
            <DrawerTitle>{title}</DrawerTitle>
            {description && <DrawerDescription>{description}</DrawerDescription>}
          </DrawerHeader>
          <div className="min-h-0 flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
            {/* Inside the drawer, so a tap on a profile opened here isn't a tap outside. */}
            <PlayerProfileProvider>{children}</PlayerProfileProvider>
          </div>
        </DrawerContent>
      </Drawer>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 overflow-hidden p-0 sm:p-0">
        <DialogHeader className="border-b p-4">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="max-h-[70dvh] overflow-y-auto">
          <PlayerProfileProvider>{children}</PlayerProfileProvider>
        </div>
      </DialogContent>
    </Dialog>
  );
}
