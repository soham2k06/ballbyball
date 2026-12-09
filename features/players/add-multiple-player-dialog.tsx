import { useMemo, useState } from "react";

import { Player } from "@prisma/client";
import { X } from "lucide-react";
import { toast } from "sonner";

import { useCreateMultiplePlayers } from "@/lib/hooks";
import { cn, toastError } from "@/lib/utils";
import { OverlayStateProps } from "@/types";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import LoadingButton from "@/components/ui/loading-button";
import { Textarea } from "@/components/ui/textarea";

const MAX_NAME = 20;

interface AddMultiplePlayersDialogProps extends OverlayStateProps {
  setPlayerData: React.Dispatch<React.SetStateAction<(Player | undefined)[]>>;
}

/** One name per line (commas work too). */
function parseNames(text: string) {
  const seen = new Set<string>();
  return text
    .split(/[\n,]/)
    .map((n) => n.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((name) => {
      const key = name.toLowerCase();
      const duplicate = seen.has(key);
      seen.add(key);
      return { name, duplicate, tooLong: name.length > MAX_NAME };
    });
}

function AddMultiplePlayersDialog({ open, setOpen, setPlayerData }: AddMultiplePlayersDialogProps) {
  const [text, setText] = useState("");
  const entries = useMemo(() => parseNames(text), [text]);
  const valid = entries.filter((e) => !e.duplicate && !e.tooLong).map((e) => e.name);
  const problems = entries.length - valid.length;

  const { mutate, isPending } = useCreateMultiplePlayers();

  function removeEntry(index: number) {
    setText(
      entries
        .filter((_, i) => i !== index)
        .map((e) => e.name)
        .join("\n"),
    );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (problems) {
      toast.error(`Fix ${problems} highlighted name${problems === 1 ? "" : "s"} first`);
      return;
    }
    if (!valid.length) {
      toast.error("Enter at least one name");
      return;
    }
    const names = valid;
    setPlayerData((prev) => [
      ...prev,
      ...(names.map((name) => ({
        name,
        id: "optimistic" + Math.random().toString(36),
      })) as Player[]),
    ]);
    setOpen(false);

    mutate(names, {
      onError: (error) => {
        toastError(error);
        setPlayerData((prev) => prev.filter((p) => !names.includes(p?.name ?? "")));
      },
      onSuccess: () => setText(""),
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="gap-0 p-0 sm:p-0">
        <DialogHeader className="border-b p-4">
          <DialogTitle>Add multiple players</DialogTitle>
          <DialogDescription>
            Type or paste names, one per line. Commas work too.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="flex flex-col">
          <div className="space-y-3 p-4">
            <Label htmlFor="bulk-player-names" className="sr-only">
              Player names
            </Label>
            <Textarea
              id="bulk-player-names"
              autoFocus
              rows={6}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"Rahul\nAmit\nPriya"}
              autoCapitalize="words"
              className="resize-none text-base sm:text-sm"
            />

            {!!entries.length && (
              <div>
                <p className="mb-2 text-xs text-muted-foreground">
                  {valid.length} player{valid.length === 1 ? "" : "s"} to add
                  {!!problems && (
                    <span className="text-destructive">
                      {" "}
                      · fix {problems} highlighted name{problems === 1 ? "" : "s"}
                    </span>
                  )}
                </p>
                <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                  {entries.map((entry, i) => (
                    <li
                      key={`${entry.name}-${i}`}
                      className={cn(
                        "flex max-w-full items-center gap-1 rounded-full border py-0.5 pl-2.5 pr-1 text-xs",
                        entry.duplicate || entry.tooLong
                          ? "border-destructive/50 bg-destructive/10 text-destructive"
                          : "bg-muted",
                      )}
                      title={
                        entry.duplicate
                          ? "Listed twice"
                          : entry.tooLong
                            ? `Longer than ${MAX_NAME} characters`
                            : undefined
                      }
                    >
                      <span className="truncate">{entry.name}</span>
                      {(entry.duplicate || entry.tooLong) && (
                        <span className="shrink-0 font-medium">
                          {entry.duplicate ? "· twice" : "· too long"}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => removeEntry(i)}
                        className="flex size-5 shrink-0 items-center justify-center rounded-full hover:bg-foreground/10"
                        aria-label={`Remove ${entry.name}`}
                      >
                        <X className="size-3" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <DialogFooter className="sticky bottom-0 border-t bg-background p-4">
            <LoadingButton
              type="submit"
              className="w-full sm:w-auto"
              disabled={isPending}
              loading={isPending}
            >
              {valid.length
                ? `Add ${valid.length} player${valid.length === 1 ? "" : "s"}`
                : "Add players"}
            </LoadingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default AddMultiplePlayersDialog;
