import { useState } from "react";

import { AlertTriangle, Check, CloudOff, Loader2 } from "lucide-react";

import type { SyncState } from "@/lib/sync/match-sync";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Replaces the old Save button: scoring is saved automatically. */
export function SyncStatus({ sync, onRetry }: { sync: SyncState; onRetry: () => void }) {
  const { status, pendingBalls, error } = sync;
  const unsynced = pendingBalls ? ` · ${pendingBalls} unsynced` : "";
  const content = {
    saved: { icon: <Check className="size-4" />, text: "Saved", tone: "text-muted-foreground" },
    saving: { icon: <Loader2 className="size-4 animate-spin" />, text: "Saving…", tone: "text-muted-foreground" },
    offline: { icon: <CloudOff className="size-4" />, text: `Offline${unsynced}`, tone: "text-amber-600 dark:text-amber-400" },
    error: { icon: <AlertTriangle className="size-4" />, text: `Not saved${unsynced}`, tone: "text-destructive" },
    conflict: { icon: <AlertTriangle className="size-4" />, text: "Conflict", tone: "text-destructive" },
  }[status];

  const canRetry = status === "offline" || status === "error";
  return (
    <button
      type="button"
      onClick={canRetry ? onRetry : undefined}
      title={error ?? (canRetry ? "Saved on this device. Tap to retry now." : undefined)}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-md px-2 text-sm font-medium",
        content.tone,
        { "cursor-default": !canRetry },
      )}
    >
      {content.icon}
      <span>{content.text}</span>
    </button>
  );
}

/** Shown when another device changed this match while this one had unsynced scoring. */
export function SyncConflictDialog({
  open,
  onKeepLocal,
  onUseServer,
}: {
  open: boolean;
  onKeepLocal: () => Promise<void>;
  onUseServer: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const run = (fn: () => Promise<void>) => async () => {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open}>
      <DialogContent removeCloseButton>
        <DialogHeader>
          <DialogTitle>Match changed somewhere else</DialogTitle>
          <DialogDescription>
            This match was updated from another device or tab while this one had unsaved scoring.
            Choose which version to keep. The other version will be discarded.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Button disabled={busy} onClick={run(onKeepLocal)}>
            Keep this device&apos;s scoring
          </Button>
          <Button disabled={busy} variant="secondary" onClick={run(onUseServer)}>
            Load the saved version
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
