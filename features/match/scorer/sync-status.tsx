import { useEffect, useState } from "react";

import { CloudCheck, CloudOff, CloudUpload, Loader2 } from "lucide-react";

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

/** Beside the score: a small cloud while saving, and a tick once it's in. Trouble gets a line of its own (`SyncProblem`). */
export function SyncIcon({ sync }: { sync: SyncState }) {
  if (sync.status !== "saved" && sync.status !== "saving") return null;
  const saving = sync.status === "saving";
  const Icon = saving ? CloudUpload : CloudCheck;
  return <Icon role="img" aria-label={saving ? "Saving" : "Saved"} className="size-4 shrink-0" />;
}

/**
 * Says that balls are only on this device so far, with a way to try again. Stays
 * up while it retries, so the page doesn't jump with every ball scored offline.
 */
export function SyncProblem({ sync, onRetry }: { sync: SyncState; onRetry: () => void }) {
  const { status, pendingBalls, error } = sync;
  const [unsent, setUnsent] = useState(false);
  useEffect(() => {
    if (status === "saved") setUnsent(false);
    else if (status !== "saving") setUnsent(true);
  }, [status]);

  // A conflict has its own dialog.
  if (!unsent || status === "conflict") return null;
  const text = { saved: "Saved", saving: "Saving…", offline: "Offline", error: "Not saved" }[status];
  return (
    <button
      type="button"
      onClick={onRetry}
      title={error ?? undefined}
      className={cn(
        "flex min-h-10 w-full items-center justify-center gap-1.5 text-sm font-medium",
        status === "error" ? "text-destructive" : "text-amber-700 dark:text-amber-400",
      )}
    >
      {status === "saving" ? <Loader2 className="size-4 animate-spin" /> : <CloudOff className="size-4" />}
      <span role="status">
        {text}
        {pendingBalls > 0 && ` · ${pendingBalls} ball${pendingBalls === 1 ? "" : "s"} only on this device`}
      </span>
      {status !== "saving" && <span className="font-bold underline underline-offset-4">Try now</span>}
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
